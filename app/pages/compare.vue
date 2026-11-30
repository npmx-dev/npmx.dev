<script setup lang="ts">
import { useRouteQuery } from '@vueuse/router'
import FacetBarChart from '~/components/Compare/FacetBarChart.vue'
import type { CommandPaletteContextCommandInput } from '~/types/command-palette'
import FacetScatterChart from '~/components/Compare/FacetScatterChart.vue'
import { CACHE_CONTROL_PAGE_HOUR } from '#shared/utils/constants'

definePageMeta({
  name: 'compare',
  preserveScrollOnQuery: true,
})

usePageCacheControl(CACHE_CONTROL_PAGE_HOUR)

const { locale } = useI18n()
const { copied, copy } = useClipboard({ copiedDuring: 2000 })

// Sync packages with URL query param (stable ref - doesn't change on other query changes)
const packagesParam = useRouteQuery<string>('packages', '', { mode: 'replace' })

// Parse package names from comma-separated string
const packages = computed({
  get() {
    if (!packagesParam.value) return []
    return packagesParam.value
      .split(',')
      .map(p => p.trim())
      .filter(p => p.length > 0)
      .slice(0, MAX_PACKAGE_SELECTION)
  },
  set(value) {
    packagesParam.value = value.length > 0 ? value.join(',') : ''
  },
})

function isChartPackage(_: unknown, index: number): boolean {
  return packages.value[index] !== NO_DEPENDENCY_ID
}

// Facet selection and info
const { selectedFacets, selectAll, deselectAll, isAllSelected, isNoneSelected } =
  useFacetSelection()

// Fetch comparison data
const { packagesData, status, getFacetValues, isFacetLoading, isColumnLoading } =
  usePackageComparison(packages)

// Fetch module replacement suggestions
const { noDepSuggestions, infoSuggestions, replacements } = useCompareReplacements(packages)

// Whether the "no dependency" baseline column is active
const showNoDependency = computed(() => packages.value.includes(NO_DEPENDENCY_ID))

// Build column definitions for real packages only (no-dep is handled separately by the grid)
const gridColumns = computed(() =>
  packages.value
    .map((pkg, i) => ({ pkg, originalIndex: i }))
    .filter(({ pkg }) => pkg !== NO_DEPENDENCY_ID)
    .map(({ pkg, originalIndex }) => {
      const parsed = parsePackageSpec(pkg)
      const data = packagesData.value?.[originalIndex]
      return {
        name: data?.package.name || parsed.name,
        version: data?.package.version || parsed.version,
        replacement: replacements.value.get(parsed.name) ?? null,
      }
    }),
)

const uniqueBasePackages = computed(() => getUniqueBasePackages(packages.value))
const canShowTrends = computed(() => uniqueBasePackages.value.length >= 2)
const isVersionComparisonComputed = computed(() => isVersionComparison(packages.value))

const filteredFacets = computed(() =>
  selectedFacets.value.filter(facet => {
    if (isVersionComparisonComputed.value && shouldHideFacetInVersionComparison(facet.id)) {
      return false
    }
    return true
  }),
)

// Whether we can add the no-dep column (not already added and have room)
const canAddNoDep = computed(
  () => packages.value.length < MAX_PACKAGE_SELECTION && !packages.value.includes(NO_DEPENDENCY_ID),
)

// Add "no dependency" column to comparison
function addNoDep() {
  if (packages.value.length >= MAX_PACKAGE_SELECTION) return
  if (packages.value.includes(NO_DEPENDENCY_ID)) return
  packages.value = [...packages.value, NO_DEPENDENCY_ID]
}

// Get loading state for each column
const columnLoading = computed(() => packages.value.map((_, i) => isColumnLoading(i)))

// Makes sense to compare if there's 2 or more packages
const canCompare = computed(() => packages.value.length >= 2)

// Allow copying only after all data is loaded
const canCopyTable = computed(
  () => packagesData.value.length >= 1 && packagesData.value.every(data => data !== null),
)

const comparisonView = usePermalink<'table' | 'charts'>('view', 'table')
const hasChartableFacets = computed(() => filteredFacets.value.some(facet => facet.chartable))

// Extract headers from columns for facet rows
const gridHeaders = computed(() =>
  gridColumns.value.map(col => (col.version ? `${col.name}@${col.version}` : col.name)),
)

/*
 * Convert the comparison grid data to a Markdown table.
 */
async function exportComparisonDataAsMarkdown() {
  const mdData: Array<Array<string>> = []
  const headers = [
    '',
    ...gridHeaders.value,
    ...(showNoDependency.value ? [$t('compare.no_dependency.label')] : []),
  ]
  mdData.push(headers)
  const maxLengths = headers.map(item => item.length)

  filteredFacets.value.forEach((facet, index) => {
    const label = facet.label
    const data = getFacetValues(facet.id)
    mdData.push([
      label,
      ...data.map(item =>
        item?.type === 'date'
          ? new Date(item.display).toLocaleDateString(locale.value, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })
          : item?.display || '',
      ),
    ])
    mdData?.[index + 1]?.forEach((item, itemIndex) => {
      if (item.length > (maxLengths?.[itemIndex] || 0)) {
        maxLengths[itemIndex] = item.length
      }
    })
  })

  const markdown = mdData.reduce((result, row, index) => {
    // replacing pipe `|` with `ǀ` (U+01C0 Latin Letter Dental Click) to avoid breaking tables
    result += `| ${row
      .map((el, ind) => el.padEnd(maxLengths[ind] || 0, ' ').replace(/\|/g, 'ǀ'))
      .join(' | ')} |`
    if (index === 0) {
      result += `\n|`
      maxLengths.forEach(len => (result += ` ${'-'.padEnd(len, '-')} |`))
    }
    result += `\n`
    return result
  }, '')

  await copy(markdown)
}

defineOgImage(
  'Compare.takumi',
  {
    packages: () => packages.value.toSorted((a, b) => a.localeCompare(b)),
    emptyDescription: () => $t('compare.packages.meta_description_empty'),
  },
  { alt: () => $t('compare.packages.meta_description_empty') },
)

const { announce } = useCommandPalette()

useCommandPaletteContextCommands(
  computed((): CommandPaletteContextCommandInput[] => {
    const commands: CommandPaletteContextCommandInput[] = [
      {
        id: 'compare-select-all',
        group: 'actions',
        label: $t('compare.facets.select_all'),
        keywords: [$t('compare.packages.section_facets')],
        iconClass: 'i-lucide:list-checks',
        action: () => {
          selectAll()
          announce($t('command_palette.announcements.facets_all_selected'))
        },
      },
      {
        id: 'compare-deselect-all',
        group: 'actions',
        label: $t('compare.facets.deselect_all'),
        keywords: [$t('compare.packages.section_facets')],
        iconClass: 'i-lucide:list-x',
        action: () => {
          deselectAll()
          announce($t('command_palette.announcements.facets_all_deselected'))
        },
      },
    ]

    if (canCompare.value && canCopyTable.value) {
      commands.push({
        id: 'compare-copy-markdown',
        group: 'actions',
        label: $t('compare.packages.copy_as_markdown'),
        keywords: [$t('compare.packages.section_comparison')],
        iconClass: 'i-lucide:copy',
        action: async () => {
          await exportComparisonDataAsMarkdown()
          announce($t('command_palette.announcements.copied_to_clipboard'))
        },
      })
    }

    if (canCompare.value && hasChartableFacets.value) {
      commands.push(
        {
          id: 'compare-view-table',
          group: 'actions',
          label: $t('compare.packages.table_view'),
          keywords: [$t('compare.packages.section_comparison')],
          iconClass: 'i-lucide:table',
          active: comparisonView.value === 'table',
          action: () => {
            comparisonView.value = 'table'
            announce(
              $t('command_palette.announcements.view_switched', {
                view: $t('compare.packages.table_view'),
              }),
            )
          },
        },
        {
          id: 'compare-view-charts',
          group: 'actions',
          label: $t('compare.packages.charts_view'),
          keywords: [$t('compare.packages.section_comparison')],
          iconClass: 'i-lucide:chart-bar-decreasing',
          active: comparisonView.value === 'charts',
          action: () => {
            comparisonView.value = 'charts'
            announce(
              $t('command_palette.announcements.view_switched', {
                view: $t('compare.packages.charts_view'),
              }),
            )
          },
        },
      )
    }

    return commands
  }),
)

useSeoMeta({
  title: () =>
    packages.value.length > 0
      ? $t('compare.packages.meta_title', { packages: packages.value.join(' vs ') })
      : $t('compare.packages.meta_title_empty'),
  ogTitle: () =>
    packages.value.length > 0
      ? $t('compare.packages.meta_title', { packages: packages.value.join(' vs ') })
      : $t('compare.packages.meta_title_empty'),
  twitterTitle: () =>
    packages.value.length > 0
      ? $t('compare.packages.meta_title', { packages: packages.value.join(' vs ') })
      : $t('compare.packages.meta_title_empty'),
  description: () =>
    packages.value.length > 0
      ? $t('compare.packages.meta_description', { packages: packages.value.join(', ') })
      : $t('compare.packages.meta_description_empty'),
  ogDescription: () =>
    packages.value.length > 0
      ? $t('compare.packages.meta_description', { packages: packages.value.join(', ') })
      : $t('compare.packages.meta_description_empty'),
  twitterDescription: () =>
    packages.value.length > 0
      ? $t('compare.packages.meta_description', { packages: packages.value.join(', ') })
      : $t('compare.packages.meta_description_empty'),
})
</script>

<template>
  <main class="container flex-1 py-12 sm:py-16 w-full">
    <div class="max-w-2xl mx-auto">
      <header class="mb-12">
        <div class="flex items-baseline justify-between gap-4 mb-4">
          <h1 class="font-mono text-3xl sm:text-4xl font-medium">
            {{ $t('compare.packages.title') }}
          </h1>
          <BackButton />
        </div>
        <p class="text-fg-muted text-lg">
          {{ $t('compare.packages.tagline') }}
        </p>
      </header>

      <!-- Package selector -->
      <section class="mb-8" aria-labelledby="packages-heading">
        <h2 id="packages-heading" class="text-xs text-fg-subtle uppercase tracking-wider mb-3">
          {{ $t('compare.packages.section_packages') }}
        </h2>
        <ComparePackageSelector v-model="packages" :max="MAX_PACKAGE_SELECTION" />

        <!-- "No dep" replacement suggestions (native, simple) -->
        <div v-if="noDepSuggestions.length > 0" class="mt-3 space-y-2">
          <CompareReplacementSuggestion
            v-for="suggestion in noDepSuggestions"
            :key="suggestion.forPackage"
            :package-name="suggestion.forPackage"
            :replacement="suggestion.replacement"
            variant="nodep"
            :show-action="canAddNoDep"
            @add-no-dep="addNoDep"
          />
        </div>

        <!-- Informational replacement suggestions (documented) -->
        <div v-if="infoSuggestions.length > 0" class="mt-3 space-y-2">
          <CompareReplacementSuggestion
            v-for="suggestion in infoSuggestions"
            :key="suggestion.forPackage"
            :package-name="suggestion.forPackage"
            :replacement="suggestion.replacement"
            variant="info"
          />
        </div>
      </section>

      <!-- Facet selector -->
      <section class="mb-8" aria-labelledby="facets-heading">
        <div class="flex items-center gap-2 mb-3">
          <h2 id="facets-heading" class="text-xs text-fg-subtle uppercase tracking-wider">
            {{ $t('compare.packages.section_facets') }}
          </h2>
          <ButtonBase
            size="sm"
            :aria-pressed="isAllSelected"
            :disabled="isAllSelected"
            :aria-label="$t('compare.facets.select_all')"
            @click="selectAll"
          >
            {{ $t('compare.facets.all') }}
          </ButtonBase>
          <span class="text-3xs text-fg-muted/40" aria-hidden="true">/</span>
          <ButtonBase
            size="sm"
            :aria-pressed="isNoneSelected"
            :disabled="isNoneSelected"
            :aria-label="$t('compare.facets.deselect_all')"
            @click="deselectAll"
          >
            {{ $t('compare.facets.none') }}
          </ButtonBase>
        </div>
        <CompareFacetSelector :is-version-comparison="isVersionComparisonComputed" />
      </section>

      <!-- Comparison grid -->
      <section v-if="canCompare" class="mt-10" aria-labelledby="comparison-heading">
        <CopyToClipboardButton
          v-if="canCopyTable"
          :copied="copied"
          :copy-text="$t('compare.packages.copy_as_markdown')"
          class="mb-4"
          :button-attrs="{ class: 'hidden md:inline-flex' }"
          @click="exportComparisonDataAsMarkdown"
        >
          <h2 id="comparison-heading" class="text-xs text-fg-subtle uppercase tracking-wider">
            {{ $t('compare.packages.section_comparison') }}
          </h2>
        </CopyToClipboardButton>

        <h2
          v-else
          id="comparison-heading"
          class="text-xs text-fg-subtle uppercase tracking-wider mb-4"
        >
          {{ $t('compare.packages.section_comparison') }}
        </h2>

        <div
          v-if="
            (status === 'pending' || status === 'idle') &&
            (!packagesData || packagesData.every(p => p === null))
          "
          class="flex items-center justify-center py-12"
        >
          <LoadingSpinner :text="$t('compare.packages.loading')" />
        </div>

        <div v-else-if="packagesData && packagesData.some(p => p !== null)">
          <!-- View tabs -->
          <TabRoot
            v-model="comparisonView"
            default-value="table"
            id-prefix="comparison"
            class="mt-4"
          >
            <TabList :ariaLabel="$t('compare.packages.section_comparison')">
              <TabItem value="table" tab-id="comparison-tab-table" icon="i-lucide:table">
                {{ $t('compare.packages.table_view') }}
              </TabItem>
              <TabItem
                value="charts"
                tab-id="comparison-tab-charts"
                icon="i-lucide:chart-bar-decreasing"
              >
                {{ $t('compare.packages.charts_view') }}
              </TabItem>
            </TabList>

            <!-- Data table -->
            <TabPanel value="table" panel-id="comparison-panel-table">
              <!-- Desktop: Grid layout -->
              <div class="hidden md:block overflow-x-auto mt-4">
                <CompareComparisonGrid
                  :columns="gridColumns"
                  :show-no-dependency="showNoDependency"
                >
                  <CompareFacetRow
                    v-for="facet in filteredFacets"
                    :key="facet.id"
                    :label="facet.label"
                    :description="facet.description"
                    :values="getFacetValues(facet.id)"
                    :facet-loading="isFacetLoading(facet.id)"
                    :column-loading="columnLoading"
                    :bar="facet.id !== 'lastUpdated'"
                    :headers="gridHeaders"
                  />
                </CompareComparisonGrid>
              </div>

              <!-- Mobile: Card-based layout -->
              <div class="md:hidden space-y-3 mt-4">
                <CompareFacetCard
                  v-for="facet in filteredFacets"
                  :key="facet.id"
                  :label="facet.label"
                  :description="facet.description"
                  :values="getFacetValues(facet.id)"
                  :facet-loading="isFacetLoading(facet.id)"
                  :column-loading="columnLoading"
                  :bar="facet.id !== 'lastUpdated'"
                  :headers="gridHeaders"
                />
              </div>
            </TabPanel>

            <!-- Charts: per-facet bars & scatter -->
            <TabPanel value="charts" panel-id="comparison-panel-charts">
              <div
                v-if="filteredFacets.some(facet => facet.chartable)"
                class="sm:grid grid-cols-2 gap-x-4"
              >
                <div
                  v-for="facet in filteredFacets.filter(facet => facet.chartable)"
                  :key="facet.id"
                  class="my-6"
                >
                  <FacetBarChart
                    :values="getFacetValues(facet.id).filter(isChartPackage)"
                    :packages="packages.filter(isChartPackage)"
                    :packages-data="packagesData.filter(isChartPackage)"
                    :label="facet.label"
                    :description="facet.description"
                    :facet-id="facet.id"
                    :facet-loading="isFacetLoading(facet.id)"
                  />
                </div>
              </div>
              <p v-else class="py-12 text-center text-fg-subtle">
                {{ $t('compare.packages.no_chartable_data') }}
              </p>
              <div>
                <FacetScatterChart
                  v-if="packages.length"
                  :packages="packages.filter(isChartPackage)"
                  :packages-data="packagesData.filter(isChartPackage)"
                />
              </div>
            </TabPanel>
          </TabRoot>

          <template v-if="canShowTrends">
            <h2
              id="trends-comparison-heading"
              class="text-xs text-fg-subtle uppercase tracking-wider mb-4 mt-10"
            >
              {{ $t('compare.facets.trends.title') }}
            </h2>

            <CompareLineChart :packages="uniqueBasePackages" />
          </template>
        </div>

        <div v-else-if="status === 'error'" class="text-center py-12" role="alert">
          <p class="text-fg-muted">{{ $t('compare.packages.error') }}</p>
        </div>
        <div v-else class="flex items-center justify-center py-12">
          <LoadingSpinner :text="$t('compare.packages.loading')" />
        </div>
      </section>

      <!-- Empty state -->
      <section
        v-else
        class="text-center px-1.5 py-16 border border-dashed border-border-hover rounded-lg"
      >
        <div
          class="i-lucide:git-compare w-12 h-12 text-fg-subtle mx-auto mb-4"
          aria-hidden="true"
        />
        <h2 class="font-mono text-lg text-fg-muted mb-2">
          {{ $t('compare.packages.empty_title') }}
        </h2>
        <p class="text-sm text-fg-subtle max-w-md mx-auto">
          {{ $t('compare.packages.empty_description') }}
        </p>
      </section>
    </div>
  </main>
</template>
