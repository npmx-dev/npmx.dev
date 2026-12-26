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
  let serverStatus: DirectDependencyHealthResult['sourceStatus'] = 'ok'
  let hasSuccessfulResponse = false
  let generation = 0

  function getSourceStatus(failedKeys: Set<string>): DirectDependencyHealthResult['sourceStatus'] {
    const failureStatus = hasSuccessfulResponse ? 'partial' : 'failed'
    return combineSourceStatuses([serverStatus, failedKeys.size > 0 ? failureStatus : 'ok'])
  }

  watch(
    () => toValue(dependencies),
    () => {
      generation++
      settled.clear()
      failed.clear()
      serverStatus = 'ok'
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
      serverStatus = combineSourceStatuses([serverStatus, result.sourceStatus ?? 'ok'])
      hasSuccessfulResponse = true
      for (const candidateKey of batchKeys) failed.delete(candidateKey)
      const unsupported = new Set(result.unsupported ?? [])
      const newUnsupported = new Set(health.value.unsupported)

      for (const candidateKey of batchKeys) {
        const itemSpec: DependencySpec | undefined = deps[candidateKey]
        if (!itemSpec) continue
        const targetName = itemSpec.name

        if (unsupported.has(targetName)) {
          newUnsupported.add(candidateKey)
        }

        const vulnInfo = getOwnEntry(result.vulnerable, targetName)
        if (vulnInfo) {
          newVulnerable[candidateKey] = vulnInfo
        }

        const depInfo = getOwnEntry(result.deprecated, targetName)
        if (depInfo) {
          newDeprecated[candidateKey] = depInfo
        }

        const resolvedVersion = getOwnEntry(result.resolvedVersions, targetName)
        if (resolvedVersion) {
          newResolvedVersions[candidateKey] = resolvedVersion
        }
      }

      health.value = {
        vulnerable: newVulnerable,
        deprecated: newDeprecated,
        resolvedVersions: newResolvedVersions,
        sourceStatus: getSourceStatus(failed),
        unsupported: [...newUnsupported],
      }
    } catch {
      if (currentGeneration === generation) {
        for (const candidateKey of batchKeys) {
          settled.delete(candidateKey)
          failed.add(candidateKey)
        }
        health.value = { ...health.value, sourceStatus: getSourceStatus(failed) }
      }
    }
  }

  return { health, requestHealth }
}
