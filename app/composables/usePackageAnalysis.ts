import type { DevDependencySuggestion } from '#shared/utils/dev-dependency'
import type { ModuleFormat, TypesStatus, CreatePackageInfo } from '#shared/utils/package-analysis'

export interface PackageAnalysisResponse {
  package: string
  version: string
  moduleFormat: ModuleFormat
  types: TypesStatus
  devDependencySuggestion: DevDependencySuggestion
  engines?: {
    node?: string
    npm?: string
  }
  createPackage?: CreatePackageInfo
  originalPackageName?: string
}

/**
 * Composable for fetching package analysis data (module format, types info, etc.)
 */
export function usePackageAnalysis(
  packageName: MaybeRefOrGetter<string>,
  version?: MaybeRefOrGetter<string | null | undefined>,
) {
  const pageCacheControl = import.meta.server ? useResponseHeader('cache-control') : undefined
  return useLazyFetch<PackageAnalysisResponse>(
    () => {
      const name = toValue(packageName)
      const ver = toValue(version)
      const base = `/api/registry/analysis/${name}`
      return ver ? `${base}/v/${ver}` : base
    },
    {
      onResponse({ response }) {
        // Versioned pages embed this result and can themselves be cached for a day.
        if (pageCacheControl && response.headers.get('cache-control') === 'no-store') {
          pageCacheControl.value = 'no-store'
        }
      },
    },
  )
}
