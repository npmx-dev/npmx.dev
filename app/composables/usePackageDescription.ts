import type { PackageMetaResponse } from '#shared/types/npm-registry'
import { encodePackageName } from '#shared/utils/npm'

/** Lazily load the npm description of a package. An empty name skips the request. */
export function usePackageDescription(packageName: MaybeRefOrGetter<string>) {
  return useLazyAsyncData(
    () => `package-description:${toValue(packageName)}`,
    async (_nuxtApp, { signal }) => {
      const name = toValue(packageName)
      if (!name) return null

      const { description } = await $fetch<PackageMetaResponse>(
        `/api/registry/package-meta/${encodePackageName(name)}`,
        { signal },
      )
      return description ?? null
    },
  )
}
