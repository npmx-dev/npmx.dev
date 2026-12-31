import type { DirectDependencyHealthResult } from '#shared/types/dependency-analysis'
import type { DependencySpec } from '~/utils/npm/package-dependency-sections'
import { DIRECT_DEPS_HEALTH_MAX } from '#shared/utils/constants'
import { combineSourceStatuses } from '#shared/utils/security-sources'

const EMPTY_HEALTH: DirectDependencyHealthResult = {
  vulnerable: {},
  deprecated: {},
  resolvedVersions: {},
  sourceStatus: 'ok',
  unsupported: [],
}

function getOwnEntry<T>(record: Record<string, T> | undefined, key: string): T | undefined {
  return record && Object.hasOwn(record, key) ? record[key] : undefined
}

/** Lazily fetch direct dependency health in display-order batches. */
export function useDirectDependencyHealth(
  dependencies: MaybeRefOrGetter<Record<string, DependencySpec> | undefined>,
  orderedNames: MaybeRefOrGetter<readonly string[]>,
) {
  const health = shallowRef<DirectDependencyHealthResult>(EMPTY_HEALTH)

  const settled = new Set<string>()
  const failed = new Set<string>()
  const rejected = new Set<string>()
  const batchFailures = new Map<string, DirectDependencyHealthResult['sourceStatus']>()
  let hasSuccessfulResponse = false
  let generation = 0

  function getSourceStatus(): DirectDependencyHealthResult['sourceStatus'] {
    const statuses: DirectDependencyHealthResult['sourceStatus'][] = [...batchFailures.values()]
    if (rejected.size > 0) {
      statuses.push(hasSuccessfulResponse ? 'partial' : 'failed')
    }
    return combineSourceStatuses(statuses)
  }

  watch(
    () => toValue(dependencies),
    () => {
      generation++
      settled.clear()
      failed.clear()
      rejected.clear()
      batchFailures.clear()
      hasSuccessfulResponse = false
      health.value = EMPTY_HEALTH
    },
    { immediate: true },
  )

  async function requestHealth(name: string) {
    if (!import.meta.client || settled.has(name)) return

    const deps = toValue(dependencies)
    if (!deps || !deps[name]) return

    const ordered = toValue(orderedNames)
    const startIndex = ordered.indexOf(name)
    if (startIndex === -1) return

    const batchKeys: string[] = []
    const batchPayload: Record<string, string> = {}

    for (let i = startIndex; i < ordered.length; i++) {
      const candidate = ordered[i]!
      if (settled.has(candidate)) continue
      const itemSpec: DependencySpec | undefined = deps[candidate]
      if (!itemSpec) continue

      const targetName = itemSpec.name
      const targetVersion = itemSpec.version

      if (Object.hasOwn(batchPayload, targetName) && batchPayload[targetName] !== targetVersion) {
        continue
      }

      batchPayload[targetName] = targetVersion
      settled.add(candidate)
      batchKeys.push(candidate)
      if (Object.keys(batchPayload).length === DIRECT_DEPS_HEALTH_MAX) break
    }

    if (batchKeys.length === 0) return

    const currentGeneration = generation

    try {
      const result = await $fetch<DirectDependencyHealthResult>(
        '/api/registry/direct-deps-health',
        {
          method: 'POST',
          body: { dependencies: batchPayload },
        },
      )

      if (currentGeneration !== generation) return

      const newVulnerable = { ...health.value.vulnerable }
      const newDeprecated = { ...health.value.deprecated }
      const newResolvedVersions = { ...health.value.resolvedVersions }
      const responseStatus = result.sourceStatus ?? 'ok'
      const unsupported = new Set(result.unsupported ?? [])
      const newUnsupported = new Set(health.value.unsupported)
      hasSuccessfulResponse = true
      if (responseStatus === 'ok') {
        for (const candidateKey of batchKeys) {
          failed.delete(candidateKey)
          rejected.delete(candidateKey)
          batchFailures.delete(candidateKey)
          delete newVulnerable[candidateKey]
          delete newDeprecated[candidateKey]
          delete newResolvedVersions[candidateKey]
          newUnsupported.delete(candidateKey)
        }
      } else {
        for (const candidateKey of batchKeys) {
          settled.delete(candidateKey)
          failed.add(candidateKey)
          rejected.delete(candidateKey)
          batchFailures.set(candidateKey, responseStatus)
        }
      }

      for (const candidateKey of batchKeys) {
        const itemSpec: DependencySpec | undefined = deps[candidateKey]
        if (!itemSpec) continue
        const targetName = itemSpec.name

        if (unsupported.has(targetName)) {
          newUnsupported.add(candidateKey)
        }

        const resolvedVersion = getOwnEntry(result.resolvedVersions, targetName)
        if (resolvedVersion) {
          if (resolvedVersion !== getOwnEntry(newResolvedVersions, candidateKey)) {
            delete newVulnerable[candidateKey]
            delete newDeprecated[candidateKey]
          }
          newResolvedVersions[candidateKey] = resolvedVersion
        }

        const vulnInfo = getOwnEntry(result.vulnerable, targetName)
        if (vulnInfo) {
          newVulnerable[candidateKey] = vulnInfo
        }

        const depInfo = getOwnEntry(result.deprecated, targetName)
        if (depInfo) {
          newDeprecated[candidateKey] = depInfo
        }
      }

      health.value = {
        vulnerable: newVulnerable,
        deprecated: newDeprecated,
        resolvedVersions: newResolvedVersions,
        sourceStatus: getSourceStatus(),
        unsupported: [...newUnsupported],
      }
    } catch {
      if (currentGeneration === generation) {
        for (const candidateKey of batchKeys) {
          settled.delete(candidateKey)
          failed.add(candidateKey)
          rejected.add(candidateKey)
          batchFailures.delete(candidateKey)
        }
        health.value = { ...health.value, sourceStatus: getSourceStatus() }
      }
    }
  }

  async function retryFailed() {
    if (!import.meta.client || failed.size === 0) return

    const ordered = toValue(orderedNames)
    const keys = [...failed].sort((a, b) => ordered.indexOf(a) - ordered.indexOf(b))
    await Promise.all(keys.map(key => requestHealth(key)))
  }

  return { health, requestHealth, retryFailed }
}
