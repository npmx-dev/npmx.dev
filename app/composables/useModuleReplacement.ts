import type { ModuleReplacement, ModuleReplacementMapping } from 'module-replacements'

export function useModuleReplacement(packageName: MaybeRefOrGetter<string | undefined>) {
  return useLazyAsyncData<{
    mapping: ModuleReplacementMapping
    replacement: ModuleReplacement
  } | null>(
    () => `module-replacement:${toValue(packageName) ?? ''}`,
    async () => {
      const pkg = toValue(packageName)
      if (!pkg) return null
      return fetchModuleReplacement(pkg)
    },
  )
}
