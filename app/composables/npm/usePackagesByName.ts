import type { NpmSearchResult } from '#shared/types'
import { hash } from 'ohash'

/**
 * Card metadata for packages by exact name. Missing packages are left out.
 *
 * Always Algolia, whatever the search provider setting: it returns every name in one request,
 * where the registry would need one request per package.
 */
export function usePackagesByName(names: MaybeRefOrGetter<string[]>) {
  const { getPackagesByName } = useAlgoliaSearch()

  return useLazyAsyncData(
    () => `packages-by-name:${hash(toValue(names))}`,
    async () => {
      const packageNames = toValue(names)
      if (packageNames.length === 0) return new Map<string, NpmSearchResult>()
      const { objects } = await getPackagesByName(packageNames)
      return new Map(objects.map(result => [result.package.name, result]))
    },
    // Client-only so page views never send our server to Algolia; callers show placeholders
    { server: false, default: () => new Map<string, NpmSearchResult>() },
  )
}
