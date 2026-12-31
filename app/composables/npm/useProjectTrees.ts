import type { ResolvedTree } from '~/utils/dependency-tree'
import type { LockfilePackage } from '~/utils/tools/lockfile'
import type { PackageJsonDependency } from '~/utils/tools/package-json'

/** Trees by dependency name; `null` when a dependency could not be analyzed */
export function useProjectTrees(
  dependencies: MaybeRefOrGetter<PackageJsonDependency[]>,
  packages: MaybeRefOrGetter<LockfilePackage[]>,
) {
  const unlocked = computed(() => toValue(dependencies).filter(dep => !dep.packageId))
  const registryTrees = useDependencyTrees(unlocked)
  const locked = useLockedDependencyTrees(dependencies, packages)

  const trees = computed(
    () => new Map<string, ResolvedTree | null>([...registryTrees.value, ...locked.trees.value]),
  )

  const progress = computed(() => {
    const results = [...registryTrees.value.values()]
    return {
      total: unlocked.value.filter(dep => !dep.nonRegistry).length + locked.total.value,
      analyzed: results.length + locked.analyzed.value,
      failed: results.filter(tree => tree === null).length,
      unchecked: results.reduce(
        (sum, tree) => sum + (tree?.failedQueries || 0),
        locked.failedQueries.value,
      ),
    }
  })

  return { trees, progress }
}
