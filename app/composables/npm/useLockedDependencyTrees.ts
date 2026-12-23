import type { PackageHealth, PackagesHealthResult } from '#shared/types/dependency-analysis'
import type { LockfilePackage } from '~/utils/tools/lockfile'
import type { PackageJsonDependency } from '~/utils/tools/package-json'
import { mapWithConcurrency } from '#shared/utils/async'
import { DIRECT_DEPS_HEALTH_MAX } from '#shared/utils/constants'
import { buildLockedTrees, getInstalledPackages } from '~/utils/tools/locked-tree'

const HEALTH_FETCH_CONCURRENCY = 3

export function useLockedDependencyTrees(
  dependencies: MaybeRefOrGetter<PackageJsonDependency[]>,
  packages: MaybeRefOrGetter<LockfilePackage[]>,
) {
  const health = shallowRef<ReadonlyMap<string, PackageHealth>>(new Map())
  const analyzed = shallowRef(0)
  const failedQueries = shallowRef(0)

  const packagesById = computed(() =>
    getInstalledPackages(toValue(dependencies), toValue(packages)),
  )

  const releases = computed(() => {
    const unique = new Map<string, { name: string; version: string }>()
    for (const { name, version, nonRegistry } of packagesById.value.values()) {
      if (version && !nonRegistry) unique.set(`${name}@${version}`, { name, version })
    }
    return [...unique.values()]
  })

  watch(
    releases,
    async (all, _, onCleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      onCleanup(() => controller.abort())

      health.value = new Map()
      analyzed.value = 0
      failedQueries.value = 0

      const batches: (typeof all)[] = []
      for (let offset = 0; offset < all.length; offset += DIRECT_DEPS_HEALTH_MAX) {
        batches.push(all.slice(offset, offset + DIRECT_DEPS_HEALTH_MAX))
      }

      await mapWithConcurrency(
        batches,
        async batch => {
          if (signal.aborted) return
          const result = await $fetch<PackagesHealthResult>('/api/registry/packages-health', {
            method: 'POST',
            body: { packages: batch },
            signal,
            retry: 1,
          }).catch(() => null)
          if (signal.aborted) return

          analyzed.value += batch.length
          failedQueries.value += result ? result.failedQueries : batch.length
          if (!result) return
          const merged = new Map(health.value)
          for (const pkg of result.packages) merged.set(`${pkg.name}@${pkg.version}`, pkg)
          health.value = merged
        },
        HEALTH_FETCH_CONCURRENCY,
      )
    },
    { immediate: true },
  )

  const trees = computed(() =>
    buildLockedTrees(toValue(dependencies), packagesById.value, health.value),
  )

  return { trees, analyzed, failedQueries, total: computed(() => releases.value.length) }
}
