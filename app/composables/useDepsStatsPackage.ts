import type { LockfilePackage } from '~/utils/tools/lockfile'
import type { PackageJsonDependency } from '~/utils/tools/package-json'
import { parseProjectFile } from '~/utils/tools/project-file'

export function useDepsStatsPackage() {
  const { t } = useI18n()

  const fileName = useState<string | null>('deps-stats:file-name', () => null)
  const packageName = useState<string | null>('deps-stats:package-name', () => null)
  const parseError = useState<string | null>('deps-stats:parse-error', () => null)
  const dependencies = useState<PackageJsonDependency[]>('deps-stats:dependencies', () => [])
  const packages = useState<LockfilePackage[]>('deps-stats:packages', () => shallowRef([]))

  const defaultDependency = computed(() => dependencies.value.find(dep => !dep.nonRegistry))
  const hasParsedFile = computed(() => fileName.value !== null && !parseError.value)

  function clear() {
    fileName.value = null
    packageName.value = null
    dependencies.value = []
    packages.value = []
    parseError.value = null
  }

  function parse(file: File, text: string): PackageJsonDependency | null {
    try {
      const parsed = parseProjectFile(text)
      fileName.value = file.name
      parseError.value = null
      packageName.value = parsed.name || null
      dependencies.value = parsed.dependencies
      packages.value = parsed.packages
      return defaultDependency.value ?? null
    } catch (error) {
      clear()
      fileName.value = file.name
      parseError.value =
        error instanceof Error ? error.message : t('deps_stats.upload.invalid_package_json')
      return null
    }
  }

  return {
    fileName,
    packageName,
    parseError,
    dependencies,
    packages,
    hasParsedFile,
    parse,
    clear,
    defaultDependency,
  }
}
