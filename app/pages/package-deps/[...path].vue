<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type {
  DepSectionId,
  DependencySortOption,
  PackageDependencyItem,
} from '#shared/types/package-dependencies'
import type { FilterChip } from '#shared/types/preferences'
import { setResponseHeader } from 'h3'
import { debounce } from 'perfect-debounce'
import { DEFAULT_FILTERS } from '#shared/types/preferences'
import { getInvalidPackageNameError } from '#shared/utils/npm'
import { normalizeSearchParam } from '#shared/utils/url'
import {
  getDefaultDependencySection,
  getDependencySpecKey,
  getPackageDependencyData,
  isDepSectionId,
} from '~/utils/npm/package-dependency-sections'

definePageMeta({
  name: 'dependencies',
  path: '/package-deps/:path+',
  alias: ['/package/dependencies/:path+', '/dependencies/:path+'],
  scrollMargin: 160,
  preserveScrollOnQuery: true,
})

const route = useRoute('dependencies')
const router = useRouter()

const { packageName, requestedVersion } = usePackageRoute()

if (import.meta.server) {
  const invalidPackageNameError = getInvalidPackageNameError(packageName.value)
  if (invalidPackageNameError) {
    throw createError({ status: 404, message: invalidPackageNameError })
  }
}

const {
  data: resolvedVersion,
  status: resolvedStatus,
  pending: resolvedPending,
} = await useResolvedVersion(packageName, requestedVersion)

if (
  import.meta.server &&
  !resolvedVersion.value &&
  ['success', 'error'].includes(resolvedStatus.value)
) {
  throw createError({
    statusCode: 404,
    statusMessage: $t('package.not_found'),
    message: $t('package.not_found_message'),
  })
}

watch(
  [resolvedStatus, resolvedVersion],
  ([status, version]) => {
    if ((!version && status === 'success') || status === 'error') {
      showError({
        statusCode: 404,
        statusMessage: $t('package.not_found'),
        message: $t('package.not_found_message'),
      })
    }
  },
  { immediate: true },
)

const { data: pkg, status: pkgStatus } = await usePackage(
  packageName,
  () => resolvedVersion.value ?? requestedVersion.value,
)
const { versions: commandPaletteVersions, ensureLoaded: ensureCommandPaletteVersionsLoaded } =
  useCommandPalettePackageVersions(packageName)

const latestVersionTag = computed(() => pkg.value?.['dist-tags']?.latest ?? null)

function preserveQuery(target: RouteLocationRaw): RouteLocationRaw {
  if (typeof target === 'string') return target
  return { ...target, query: { ...route.query } }
}

if (import.meta.server && !requestedVersion.value && packageName.value) {
  const app = useNuxtApp()
  const latest = await fetchLatestVersion(packageName.value)
  if (latest) {
    setResponseHeader(useRequestEvent()!, 'Cache-Control', 'no-cache')
    app.runWithContext(() =>
      navigateTo(preserveQuery(dependenciesRoute(packageName.value, latest)), {
        redirectCode: 302,
      }),
    )
  }
}

watch(
  [requestedVersion, latestVersionTag, packageName],
  ([reqVer, latest, name]) => {
    if (!reqVer && latest && name) {
      router.replace(preserveQuery(dependenciesRoute(name, latest)))
    }
  },
  { immediate: true },
)

const displayVersion = computed(() => pkg.value?.requestedVersion ?? null)

const isPkgLoading = computed(
  () =>
    resolvedPending.value ||
    pkgStatus.value === 'idle' ||
    pkgStatus.value === 'pending' ||
    (pkgStatus.value === 'success' && !displayVersion.value),
)

const DEFAULT_SORT: DependencySortOption = 'name-asc'

function parseSectionsFromQuery(queryValue: unknown): DepSectionId[] {
  if (!queryValue) return []
  const rawList = Array.isArray(queryValue) ? queryValue : [queryValue]
  const parsed: DepSectionId[] = []
  for (const item of rawList) {
    if (typeof item === 'string') {
      const parts = item.split(',')
      for (const part of parts) {
        const trimmed = part.trim()
        if (isDepSectionId(trimmed) && !parsed.includes(trimmed)) {
          parsed.push(trimmed)
        }
      }
    }
  }
  return parsed
}

const filter = ref(normalizeSearchParam(route.query.q))
const initialQuerySort = normalizeSearchParam(route.query.sort) as DependencySortOption
const sort = ref<DependencySortOption>(
  [
    'name-asc',
    'name-desc',
    'downloads-week-asc',
    'downloads-week-desc',
    'updated-asc',
    'updated-desc',
  ].includes(initialQuerySort)
    ? initialQuerySort
    : DEFAULT_SORT,
)

const initialQuerySections = parseSectionsFromQuery(route.query.sections ?? route.query.section)
const activeSections = ref<DepSectionId[]>(
  initialQuerySections.length > 0 ? initialQuerySections : ['dependencies'],
)

const dependencyData = computed(() =>
  getPackageDependencyData(displayVersion.value, activeSections.value),
)
const sections = computed(() => dependencyData.value.sections)
const allSectionItems = computed(() => dependencyData.value.allItems)

watch(
  sections,
  s => {
    if (s.length > 0) {
      const validActive = activeSections.value.filter(id => s.some(sec => sec.id === id))
      if (validActive.length === 0) {
        const defaultSec = getDefaultDependencySection(s)
        activeSections.value = defaultSec ? [defaultSec] : s.map(sec => sec.id)
      }
    }
  },
  { immediate: true },
)

let lastWrittenSections: string | undefined | null = null

const updateUrl = debounce(() => {
  const newQ = filter.value.trim() || undefined
  const newSort = sort.value !== DEFAULT_SORT ? sort.value : undefined

  const defaultSec =
    sections.value.length > 0 ? getDefaultDependencySection(sections.value) : 'dependencies'
  const isDefaultSections =
    activeSections.value.length === 1 && activeSections.value[0] === defaultSec
  const newSections = isDefaultSections ? undefined : activeSections.value.join(',')

  const currentQ = normalizeSearchParam(route.query.q) || undefined
  const currentSort = normalizeSearchParam(route.query.sort) || undefined
  const currentSections =
    parseSectionsFromQuery(route.query.sections ?? route.query.section).join(',') || undefined

  if (
    currentQ !== newQ ||
    currentSort !== newSort ||
    currentSections !== newSections ||
    route.query.section !== undefined
  ) {
    const query = { ...route.query }
    delete query.section
    if (newQ) query.q = newQ
    else delete query.q

    if (newSort) query.sort = newSort
    else delete query.sort

    if (newSections) query.sections = newSections
    else delete query.sections

    lastWrittenSections = newSections
    router.replace({ query })
  }
}, 300)

watch([filter, sort, activeSections], () => {
  updateUrl()
})

watch(
  () => route.query,
  newQuery => {
    const qFromUrl = normalizeSearchParam(newQuery.q)
    if (filter.value !== qFromUrl) {
      filter.value = qFromUrl
    }

    const sortFromUrl = normalizeSearchParam(newQuery.sort) as DependencySortOption
    const validSort = [
      'name-asc',
      'name-desc',
      'downloads-week-asc',
      'downloads-week-desc',
      'updated-asc',
      'updated-desc',
    ].includes(sortFromUrl)
      ? sortFromUrl
      : DEFAULT_SORT
    if (sort.value !== validSort) {
      sort.value = validSort
    }

    const sectionsFromUrl = parseSectionsFromQuery(newQuery.sections ?? newQuery.section)
    const urlSections = sectionsFromUrl.join(',') || undefined
    if (lastWrittenSections !== null && lastWrittenSections === urlSections) {
      // Ignore our own URL write so a pending debounced update cannot reset a newer selection.
      lastWrittenSections = null
      return
    }
    lastWrittenSections = null

    if (sectionsFromUrl.length > 0) {
      const isSame =
        sectionsFromUrl.length === activeSections.value.length &&
        sectionsFromUrl.every((sec, i) => sec === activeSections.value[i])
      if (!isSame) {
        activeSections.value = sectionsFromUrl
      }
    } else {
      const defaultSec =
        sections.value.length > 0 ? getDefaultDependencySection(sections.value) : 'dependencies'
      if (
        defaultSec &&
        (activeSections.value.length !== 1 || activeSections.value[0] !== defaultSec)
      ) {
        activeSections.value = [defaultSec]
      }
    }
  },
)

onBeforeUnmount(() => {
  updateUrl.cancel()
})

const allDependencies = computed(() => {
  return dependencyData.value.normalizedDependencies
})

const versionUrlPattern = computed(() => {
  const base = `/package-deps/${pkg.value?.name || packageName.value}/v/{version}`
  const secs = activeSections.value.join(',')
  return secs ? `${base}?sections=${secs}` : base
})

function depsVersionRoute(nextVersion: string): RouteLocationRaw {
  return dependenciesRoute(packageName.value, nextVersion, activeSections.value)
}

const commandPalettePackageContext = computed(() => {
  const packageData = pkg.value
  if (!packageData) return null

  return {
    packageName: packageData.name,
    resolvedVersion: resolvedVersion.value ?? packageData['dist-tags']?.latest ?? null,
    latestVersion: packageData['dist-tags']?.latest ?? null,
    versions: commandPaletteVersions.value ?? Object.keys(packageData.versions ?? {}),
  }
})

useCommandPalettePackageContext(commandPalettePackageContext, {
  onOpen: ensureCommandPaletteVersionsLoaded,
})
useCommandPalettePackageCommands(commandPalettePackageContext)
useCommandPaletteVersionCommands(commandPalettePackageContext, depsVersionRoute)

const insights = usePackageDependencyInsights(allDependencies)

const { viewMode, columns, toggleColumn, resetColumns } = usePackageListPreferences()

const { t } = useI18n()
const selectedInsights = ref<string[]>([])
const selectedKeywords = ref<string[]>([])
const keywordChips = computed<FilterChip[]>(() =>
  selectedKeywords.value.map(keyword => ({
    id: `keyword-${keyword.toLowerCase()}`,
    type: 'keywords',
    label: t('filters.chips.keyword'),
    value: keyword,
  })),
)

const packageMetaCache = usePackageMetaState()
const { searchProviderValue } = useSearchProvider()
const { getPackagesByName } = useAlgoliaSearch()

async function fetchNpmMetadataBatch(names: string[]): Promise<void> {
  await Promise.allSettled(names.map(name => fetchPackageMeta(name)))
}

async function fetchAlgoliaMetadataBatch(names: string[]): Promise<void> {
  try {
    const algoliaResult = await getPackagesByName(names)
    const newCache = { ...packageMetaCache.value }
    const fetchedNames = new Set<string>()

    for (const obj of algoliaResult.objects) {
      const p = obj.package
      newCache[p.name] = {
        name: p.name,
        version: p.version,
        description: p.description,
        keywords: p.keywords,
        license: p.license,
        date: p.date,
        links: {
          npm: p.links.npm || `https://www.npmjs.com/package/${p.name}`,
          homepage: p.links.homepage,
          repository: p.links.repository,
        },
        author: p.author,
        maintainers: p.maintainers,
        weeklyDownloads: obj.downloads?.weekly,
        deprecated: p.deprecated,
      }
      fetchedNames.add(p.name)
    }

    packageMetaCache.value = newCache

    const remaining = names.filter(name => !fetchedNames.has(name))
    if (remaining.length > 0) {
      await fetchNpmMetadataBatch(remaining)
    }
  } catch {
    await fetchNpmMetadataBatch(names)
  }
}

watch(
  [allSectionItems, searchProviderValue],
  async ([items, provider]) => {
    if (!items || items.length === 0) return
    const missingNames = Array.from(
      new Set(
        items
          .map(item => item.packageName || item.name)
          .filter(name => !packageMetaCache.value[name]),
      ),
    )
    if (missingNames.length === 0) return

    if (provider === 'algolia') {
      await fetchAlgoliaMetadataBatch(missingNames)
    } else {
      await fetchNpmMetadataBatch(missingNames)
    }
  },
  { immediate: true },
)

function itemMatchesSelectedInsights(item: PackageDependencyItem): boolean {
  const key = getDependencySpecKey(item)
  const outdated = insights.outdatedDeps.value?.[key]
  return selectedInsights.value.some(id => {
    switch (id) {
      case 'major':
        return outdated ? outdated.majorsBehind > 0 : false
      case 'minor':
        return outdated ? outdated.majorsBehind === 0 && outdated.minorsBehind > 0 : false
      case 'patch':
        return outdated
          ? outdated.majorsBehind === 0 &&
              outdated.minorsBehind === 0 &&
              outdated.resolved !== outdated.latest
          : false
      case 'vulnerable':
        return !!insights.vulnerableDeps.value?.[key]
      case 'deprecated':
        return !!insights.deprecatedDeps.value?.[key]
      case 'replacement':
        return !!insights.replacementDeps.value?.[key]
      default:
        return false
    }
  })
}

const filteredItems = computed(() => {
  const items = allSectionItems.value
  const query = filter.value.trim().toLowerCase()
  let result = query
    ? items.filter(
        item =>
          item.name.toLowerCase().includes(query) || item.packageName.toLowerCase().includes(query),
      )
    : [...items]

  if (selectedKeywords.value.length > 0) {
    result = result.filter(item => {
      const keywords = packageMetaCache.value[item.packageName || item.name]?.keywords
      if (!keywords?.length) return false
      const lowerKeywords = new Set(keywords.map(keyword => keyword.toLowerCase()))
      return selectedKeywords.value.every(keyword => lowerKeywords.has(keyword.toLowerCase()))
    })
  }

  if (selectedInsights.value.length > 0) {
    result = result.filter(itemMatchesSelectedInsights)
  }

  if (sort.value === 'updated-desc' || sort.value === 'updated-asc') {
    const mapped = result.map(item => {
      const meta = packageMetaCache.value[item.packageName || item.name]
      const timestamp = meta?.date ? Date.parse(meta.date) : 0
      return { item, timestamp }
    })
    mapped.sort((a, b) =>
      sort.value === 'updated-desc' ? b.timestamp - a.timestamp : a.timestamp - b.timestamp,
    )
    return mapped.map(m => m.item)
  }

  if (sort.value === 'downloads-week-desc' || sort.value === 'downloads-week-asc') {
    const mapped = result.map(item => {
      const meta = packageMetaCache.value[item.packageName || item.name]
      const downloads = meta?.weeklyDownloads ?? 0
      return { item, downloads }
    })
    mapped.sort((a, b) =>
      sort.value === 'downloads-week-desc' ? b.downloads - a.downloads : a.downloads - b.downloads,
    )
    return mapped.map(m => m.item)
  }

  if (sort.value === 'name-desc') {
    result.sort((a, b) => b.name.localeCompare(a.name))
  } else {
    result.sort((a, b) => a.name.localeCompare(b.name))
  }

  return result
})

const isInsightsLoading = computed(() => {
  if (selectedInsights.value.length === 0) return false
  return selectedInsights.value.some(id => {
    if (['major', 'minor', 'patch'].includes(id)) {
      return insights.outdatedStatus.value === 'pending' || insights.outdatedStatus.value === 'idle'
    }
    if (['vulnerable', 'deprecated'].includes(id)) {
      return insights.vulnStatus.value === 'pending' || insights.vulnStatus.value === 'idle'
    }
    if (id === 'replacement') {
      return (
        insights.replacementStatus.value === 'pending' ||
        insights.replacementStatus.value === 'idle'
      )
    }
    return false
  })
})

const latestVersion = computed(() => {
  if (!pkg.value) return null
  const latestTag = pkg.value['dist-tags']?.latest
  if (!latestTag) return null
  return pkg.value.versions[latestTag] ?? null
})

useSeoMeta({
  title: () =>
    pkg.value && resolvedVersion.value
      ? `${pkg.value.name}@${resolvedVersion.value} dependencies - npmx`
      : 'Dependencies - npmx',
})

defineOgImage(
  'Package.takumi',
  {
    name: () => packageName.value,
    version: () => resolvedVersion.value ?? requestedVersion.value,
    variant: 'dependency-tree',
  },
  { alt: () => `Dependencies for ${packageName.value}` },
)

const showSkeleton = shallowRef(false)

const structuredFilters = computed(() => ({
  ...DEFAULT_FILTERS,
  keywords: selectedKeywords.value,
  text: filter.value.trim(),
}))

function handleKeywordClick(keyword: string) {
  const lower = keyword.toLowerCase()
  if (selectedKeywords.value.some(current => current.toLowerCase() === lower)) {
    selectedKeywords.value = selectedKeywords.value.filter(
      current => current.toLowerCase() !== lower,
    )
  } else {
    selectedKeywords.value = [...selectedKeywords.value, keyword]
  }
}

function removeKeywordChip(chip: FilterChip) {
  const value = String(chip.value).toLowerCase()
  selectedKeywords.value = selectedKeywords.value.filter(keyword => keyword.toLowerCase() !== value)
}

const unselectedSectionsWithMatchingItems = computed(() => {
  if (selectedInsights.value.length === 0) return []

  const unselectedSections = sections.value.filter(s => !activeSections.value.includes(s.id))
  if (unselectedSections.length === 0) return []

  const matchingSections: typeof sections.value = []

  for (const section of unselectedSections) {
    if (section.items.some(itemMatchesSelectedInsights)) {
      matchingSections.push(section)
    }
  }

  return matchingSections
})

function enableUnselectedSections() {
  const idsToAdd = unselectedSectionsWithMatchingItems.value.map(s => s.id)
  activeSections.value = Array.from(new Set([...activeSections.value, ...idsToAdd]))
}
</script>

<template>
  <DevOnly>
    <ButtonBase
      class="fixed bottom-4 inset-is-4 z-50 shadow-lg rounded-full! px-3! py-2!"
      classicon="i-simple-icons:skeleton"
      variant="primary"
      title="Toggle skeleton loader (development only)"
      :aria-pressed="showSkeleton"
      @click="showSkeleton = !showSkeleton"
    >
      <span class="text-xs">Skeleton</span>
    </ButtonBase>
  </DevOnly>
  <main class="flex-1 pb-8">
    <PackageHeader
      :pkg="pkg"
      :resolved-version="resolvedVersion"
      :display-version="displayVersion"
      :latest-version="latestVersion"
      :version-url-pattern="versionUrlPattern"
      page="dependencies"
    />

    <div v-if="isPkgLoading" class="container py-20 text-center">
      <div class="i-svg-spinners:ring-resize w-8 h-8 mx-auto text-fg-muted" />
    </div>

    <div
      v-else-if="pkgStatus === 'error' || resolvedStatus === 'error'"
      role="alert"
      class="flex flex-col items-center py-20 text-center container w-full"
    >
      <h1 class="font-mono text-2xl font-medium mb-4">
        {{ $t('package.not_found') }}
      </h1>
      <p class="text-fg-muted mb-8">
        {{ $t('package.not_found_message') }}
      </p>
      <LinkBase variant="button-secondary" :to="{ name: 'index' }">{{
        $t('common.go_back_home')
      }}</LinkBase>
    </div>

    <div
      v-else-if="sections.length === 0 && pkgStatus === 'success' && resolvedStatus === 'success'"
      class="container py-20 text-center"
    >
      <p class="text-fg-muted mb-4">{{ $t('package.dependencies.none') }}</p>
      <LinkBase variant="button-secondary" :to="packageRoute(packageName, requestedVersion)">{{
        $t('code.back_to_package')
      }}</LinkBase>
    </div>

    <article v-else-if="sections.length > 0" id="package-article" class="container w-full">
      <DependenciesInsightsSummary
        v-model:selected-insights="selectedInsights"
        :sections="sections"
        :show-skeleton="showSkeleton"
        :insights="insights"
        :package-name="packageName"
      />

      <div class="py-4">
        <DependenciesToolbar
          v-model:filter="filter"
          v-model:sort="sort"
          v-model:view-mode="viewMode"
          v-model:active-sections="activeSections"
          :columns="columns"
          :filtered-count="filteredItems.length"
          :total-count="allSectionItems.length"
          :sections="sections"
          @toggle-column="toggleColumn"
          @reset-columns="resetColumns"
        />

        <FilterChips
          v-if="keywordChips.length > 0"
          class="my-3"
          :chips="keywordChips"
          @remove="removeKeywordChip"
          @clear-all="selectedKeywords = []"
        />

        <div
          v-if="unselectedSectionsWithMatchingItems.length > 0"
          class="my-3 p-3 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-200 text-xs font-mono flex items-center justify-between gap-2"
        >
          <div class="flex items-center gap-2">
            <span
              class="i-lucide:triangle-alert w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>{{
              $t('package.dependencies.insights.unselected_sections_warning', {
                sections: unselectedSectionsWithMatchingItems.map(s => s.id).join(', '),
              })
            }}</span>
          </div>
          <button
            type="button"
            class="underline font-sans font-medium hover:text-fg transition-colors cursor-pointer shrink-0"
            @click="enableUnselectedSections"
          >
            {{ $t('package.dependencies.insights.enable_sections') }}
          </button>
        </div>

        <div v-if="isInsightsLoading" class="py-12 text-center">
          <div class="i-svg-spinners:ring-resize w-6 h-6 mx-auto text-fg-muted" />
        </div>

        <DependenciesList
          v-else-if="filteredItems.length > 0"
          :items="filteredItems"
          :view-mode="viewMode"
          :columns="columns"
          :show-skeleton="showSkeleton"
          :sort="sort"
          :insights="insights"
          :filters="structuredFilters"
          @update:sort="sort = $event"
          @click-keyword="handleKeywordClick"
        />

        <p v-else class="py-12 text-center text-fg-subtle font-mono text-sm">
          {{ $t('package.dependencies.no_matches') }}
        </p>
      </div>
    </article>
  </main>
</template>
