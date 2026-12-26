import type { ModuleReplacement } from 'module-replacements'
import type { DependencySpec } from '~/utils/npm/package-dependency-sections'

async function fetchReplacements(
  deps: Record<string, DependencySpec>,
): Promise<Record<string, ModuleReplacement>> {
  const entries = Object.entries(deps)
  if (entries.length === 0) return {}

  const names = Array.from(new Set(entries.map(([, spec]) => spec.name)))
  const results = await Promise.all(
    names.map(async name => {
      try {
        const response = await fetchModuleReplacement(name)
        const replacement = response?.replacement ?? null
        return { name, replacement }
      } catch {
        return { name, replacement: null }
      }
    }),
  )

  const byName = new Map(results.map(r => [r.name, r.replacement]))
  const map: Record<string, ModuleReplacement> = {}
  for (const [key, spec] of entries) {
    const match = byName.get(spec.name)
    if (match) map[key] = match
  }
  return map
}

/**
 * Fetch module replacement suggestions for a set of dependencies.
 * Returns an AsyncData result.
 */
export function useReplacementDependencies(
  dependencies: MaybeRefOrGetter<Record<string, DependencySpec> | undefined>,
) {
  const key = computed(() => {
    const deps = toValue(dependencies)
    if (!deps) return 'replacements:none'
    const sorted = Object.keys(deps).sort()
    return sorted.length === 0
      ? 'replacements:none'
      : `replacements:${sorted.map(k => `${k}:${deps[k]!.name}@${deps[k]!.version}`).join(',')}`
  })

  return useAsyncData<Record<string, ModuleReplacement>>(
    key,
    async () => {
      const deps = toValue(dependencies)
      if (!deps || Object.keys(deps).length === 0) return {}
      return await fetchReplacements(deps)
    },
    {
      watch: [key],
      default: () => ({}),
    },
  )
}
