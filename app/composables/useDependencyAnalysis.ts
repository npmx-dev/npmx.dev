import type { VulnerabilityTreeResult } from '#shared/types/dependency-analysis'

/**
 * Shared composable for dependency analysis data (vulnerabilities, deprecated packages).
 * Fetches once and caches the result so multiple components can use it.
 * Before: useVulnerabilityTree - but now we use this for both vulnerabilities and deprecated packages.
 *
 * Client-only and lazy: resolving the whole transitive dependency graph (one packument download
 * per dependency) plus OSV queries is far too slow to block the package page's server render. The
 * data only drives the vulnerability count and the vulnerability/deprecated trees, none of which
 * need to be in the server HTML.
 *
 * `useAsyncData` dedupes by the key, so all consumers share the same request/result.
 */
export function useDependencyAnalysis(
  packageName: MaybeRefOrGetter<string>,
  version: MaybeRefOrGetter<string | null | undefined>,
) {
  const name = computed(() => toValue(packageName))
  const resolvedVersion = computed(() => toValue(version))

  return useAsyncData<VulnerabilityTreeResult | undefined>(
    () => `dependency-analysis:${name.value ?? ''}:${resolvedVersion.value ?? ''}`,
    async () => {
      const pkg = name.value
      const ver = resolvedVersion.value
      if (!pkg || !ver) return undefined

      return await $fetch<VulnerabilityTreeResult>(
        `/api/registry/vulnerabilities/${encodePackageName(pkg)}/v/${ver}`,
      )
    },
    {
      server: false,
      lazy: true,
      watch: [name, resolvedVersion],
      dedupe: 'defer',
    },
  )
}
