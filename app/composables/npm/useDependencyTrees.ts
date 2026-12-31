import type { DependencyTreeResult } from '#shared/types/dependency-analysis'
import type { PackageJsonDependency } from '~/utils/parse-package-json-deps'
import { findMaxSatisfying } from 'verkit'
import { mapWithConcurrency } from '#shared/utils/async'
import { encodePackageName, parseDependencyVersion } from '#shared/utils/npm'
import { fetchPackageVersions } from '~/utils/npm/package-versions'

const TREE_FETCH_CONCURRENCY = 6

/** Resolve declared ranges (or dist-tags) to exact versions, keyed by dependency name. */
async function resolveVersions(dependencies: PackageJsonDependency[]) {
  const versionsByPackage = await fetchPackageVersions(dependencies.map(dep => dep.packageName))

  const resolved = new Map<string, string>()
  for (const dep of dependencies) {
    const data = versionsByPackage.get(dep.packageName)
    const { range } = parseDependencyVersion(dep.range)
    if (!data || !range) continue

    const version = data.distTags[range] ?? findMaxSatisfying(data.versions, range)
    if (version) resolved.set(dep.name, version)
  }
  return resolved
}

/**
 * Progressively fetch the analyzed dependency tree of each registry dependency.
 * Trees are keyed by dependency name; `null` marks a dependency that could not be analyzed.
 */
export function useDependencyTrees(dependencies: MaybeRefOrGetter<PackageJsonDependency[]>) {
  const trees = shallowRef<ReadonlyMap<string, DependencyTreeResult | null>>(new Map())

  watch(
    () => toValue(dependencies),
    async (deps, _, onCleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      onCleanup(() => controller.abort())

      trees.value = new Map()
      const registryDeps = deps.filter(dep => !dep.nonRegistry)
      if (registryDeps.length === 0) return

      const versions = await resolveVersions(registryDeps).catch(() => new Map<string, string>())

      await mapWithConcurrency(
        registryDeps,
        async dep => {
          if (signal.aborted) return

          const version = versions.get(dep.name)
          const tree = version
            ? await $fetch<DependencyTreeResult>(
                `/api/registry/dependency-tree/${encodePackageName(dep.packageName)}/v/${version}`,
                // A just-published version may only resolve once the server refreshed its cache
                { signal, retry: 1, retryDelay: 1000 },
              ).catch(() => null)
            : null

          if (signal.aborted) return
          trees.value = new Map(trees.value).set(dep.name, tree)
        },
        TREE_FETCH_CONCURRENCY,
      )
    },
    { immediate: true },
  )

  return trees
}
