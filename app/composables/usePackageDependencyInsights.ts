import type { DirectDependencyHealthResult } from '#shared/types/dependency-analysis'
import type { DependencySpec } from '~/utils/npm/package-dependency-sections'
import { DIRECT_DEPS_HEALTH_MAX } from '#shared/utils/constants'
import { combineSourceStatuses } from '#shared/utils/security-sources'

function createEmptyHealth(): DirectDependencyHealthResult {
  return {
    vulnerable: {},
    deprecated: {},
    resolvedVersions: {},
    sourceStatus: 'ok',
    unsupported: [],
  }
}

function getOwnEntry<T>(record: Record<string, T> | undefined, key: string): T | undefined {
  return record && Object.hasOwn(record, key) ? record[key] : undefined
}

interface HealthBatch {
  keys: string[]
  payload: Record<string, string>
}

interface DirectHealthResult {
  health: DirectDependencyHealthResult
  failedBatches: number
  totalBatches: number
}

function buildHealthBatches(deps: Record<string, DependencySpec>): HealthBatch[] {
  const batches: HealthBatch[] = []

  for (const [key, spec] of Object.entries(deps)) {
    let batch = batches.find(candidate => {
      const hasTarget = Object.hasOwn(candidate.payload, spec.name)
      return hasTarget
        ? candidate.payload[spec.name] === spec.version
        : Object.keys(candidate.payload).length < DIRECT_DEPS_HEALTH_MAX
    })
    if (!batch) {
      batch = { keys: [], payload: {} }
      batches.push(batch)
    }
    batch.keys.push(key)
    if (!Object.hasOwn(batch.payload, spec.name)) {
      batch.payload[spec.name] = spec.version
    }
  }

  return batches
}

async function fetchDirectDependencyHealth(
  deps: Record<string, DependencySpec>,
): Promise<DirectHealthResult> {
  const batches = buildHealthBatches(deps)
  if (batches.length === 0) {
    return { health: createEmptyHealth(), failedBatches: 0, totalBatches: 0 }
  }

  const settled = await Promise.allSettled(
    batches.map(async batch => {
      const response = await $fetch<DirectDependencyHealthResult>(
        '/api/registry/direct-deps-health',
        {
          method: 'POST',
          body: { dependencies: batch.payload },
        },
      )
      return { batch, response }
    }),
  )

  const health = createEmptyHealth()
  let failedBatches = 0

  for (const result of settled) {
    if (result.status === 'rejected') {
      failedBatches++
      continue
    }

    const { batch, response } = result.value
    health.sourceStatus = combineSourceStatuses([
      health.sourceStatus,
      response.sourceStatus ?? 'ok',
    ])
    const unsupported = new Set(response.unsupported ?? [])
    for (const key of batch.keys) {
      const spec = deps[key]!
      const target = spec.name

      if (unsupported.has(target) && !health.unsupported.includes(key)) {
        health.unsupported.push(key)
      }

      const vulnInfo = getOwnEntry(response.vulnerable, target)
      if (vulnInfo) health.vulnerable[key] = vulnInfo

      const depInfo = getOwnEntry(response.deprecated, target)
      if (depInfo) health.deprecated[key] = depInfo

      const resolvedVersion = getOwnEntry(response.resolvedVersions, target)
      if (resolvedVersion) health.resolvedVersions[key] = resolvedVersion
    }
  }

  if (failedBatches > 0) {
    health.sourceStatus = combineSourceStatuses([
      health.sourceStatus,
      failedBatches === batches.length ? 'failed' : 'partial',
    ])
  }

  if (failedBatches === batches.length) {
    throw new Error('Failed to fetch direct dependency health')
  }

  return { health, failedBatches, totalBatches: batches.length }
}

export function usePackageDependencyInsights(
  dependencies: MaybeRefOrGetter<Record<string, DependencySpec> | undefined>,
) {
  const outdated = useOutdatedDependencies(dependencies)
  const replacements = useReplacementDependencies(dependencies)

  const healthKey = computed(() => {
    const deps = toValue(dependencies)
    if (!deps) return 'direct-health:none'
    const sorted = Object.keys(deps).sort()
    return sorted.length === 0
      ? 'direct-health:none'
      : `direct-health:${sorted.map(k => `${k}:${deps[k]!.name}@${deps[k]!.version}`).join(',')}`
  })

  const health = useAsyncData<DirectHealthResult>(
    healthKey,
    async () => {
      const deps = toValue(dependencies)
      if (!deps || Object.keys(deps).length === 0) {
        return { health: createEmptyHealth(), failedBatches: 0, totalBatches: 0 }
      }
      return await fetchDirectDependencyHealth(deps)
    },
    {
      watch: [healthKey],
      default: () => ({ health: createEmptyHealth(), failedBatches: 0, totalBatches: 0 }),
    },
  )

  const vulnerableDeps = computed(() => health.data.value?.health.vulnerable ?? {})
  const deprecatedDeps = computed(() => health.data.value?.health.deprecated ?? {})
  const resolvedDeps = computed(() => health.data.value?.health.resolvedVersions ?? {})
  const unsupportedDeps = computed(() => new Set(health.data.value?.health.unsupported ?? []))
  const vulnPartial = computed(() => {
    const data = health.data.value
    return !!data && (data.health.sourceStatus !== 'ok' || data.health.unsupported.length > 0)
  })

  const hasError = computed(() => {
    return !!(health.error.value || outdated.error.value || replacements.error.value)
  })

  return {
    outdatedDeps: outdated.data,
    outdatedStatus: outdated.status,
    outdatedHasFailures: outdated.hasFailures,
    outdatedAllFailed: outdated.allFailed,
    outdatedError: outdated.error,
    replacementDeps: replacements.data,
    replacementStatus: replacements.status,
    replacementError: replacements.error,
    vulnerableDeps,
    deprecatedDeps,
    resolvedDeps,
    unsupportedDeps,
    vulnStatus: health.status,
    vulnPartial,
    vulnError: health.error,
    hasError,
    errors: {
      vulnError: health.error,
      outdatedError: outdated.error,
      replacementError: replacements.error,
    },
  }
}

export type PackageDependencyInsights = ReturnType<typeof usePackageDependencyInsights>
