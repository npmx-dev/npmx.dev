<script setup lang="ts">
import type { PackageDependencyItem } from '#shared/types/package-dependencies'
import type { ColumnConfig, StructuredFilters } from '#shared/types/preferences'
import type { PackageDependencyInsights } from '~/composables/usePackageDependencyInsights'
import { DEFAULT_COLUMNS, DEFAULT_FILTERS } from '#shared/types/preferences'
import { getDependencySpecKey } from '~/utils/npm/package-dependency-sections'
import { getVersionClass, getOutdatedTooltip } from '~/utils/npm/problematic-dependencies'

const props = defineProps<{
  insights?: PackageDependencyInsights
  item: PackageDependencyItem
  showSkeleton: boolean
  index?: number
  columns?: ColumnConfig[]
  filters?: StructuredFilters
}>()

const { model: globalSearchQuery } = useGlobalSearch()

const activeFilters = computed<StructuredFilters>(() => {
  if (props.filters) return props.filters
  const parsed = parseSearchOperators(globalSearchQuery.value)
  return {
    ...DEFAULT_FILTERS,
    keywords: parsed.keywords ?? [],
    text: parsed.text ?? '',
  }
})

const item = computed(() => props.item)

const targetName = computed(() => item.value.packageName || item.value.name)

// Fetch rich package metadata from API (with hydrated useState caching)
const { data: meta, status: metaStatus } = usePackageMeta(targetName)

const searchResult = computed(() => {
  if (!meta.value) {
    if (metaStatus.value === 'pending' || metaStatus.value === 'idle') return null
    return {
      package: {
        name: item.value.name,
        version: item.value.range,
        date: '',
        links: {},
      },
      searchScore: 0,
    }
  }
  const result = metaToSearchResult(meta.value)
  result.package.name = item.value.name
  result.package.version = item.value.range
  return result
})

const itemKey = computed(() => getDependencySpecKey(item.value))

const resolvedVersion = computed(() => props.insights?.resolvedDeps.value?.[itemKey.value])

const packageUrl = computed(() => {
  if (resolvedVersion.value) return packageRoute(targetName.value, resolvedVersion.value)
  if (!meta.value || props.insights?.unsupportedDeps.value?.has(itemKey.value)) return undefined
  return packageRoute(targetName.value)
})

const activeColumns = computed(() => props.columns ?? DEFAULT_COLUMNS)

function isColumnVisible(id: string): boolean {
  return activeColumns.value.find(c => c.id === id)?.visible ?? false
}

const outdated = computed(() => props.insights?.outdatedDeps.value?.[itemKey.value])

const versionClass = computed(() => getVersionClass(itemKey.value, props.insights))

const isLoadingData = computed(() => {
  if (props.insights) {
    const vStatus = unref(props.insights.vulnStatus)
    const rStatus = unref(props.insights.replacementStatus)
    return (
      vStatus === 'pending' || vStatus === 'idle' || rStatus === 'pending' || rStatus === 'idle'
    )
  }
  return false
})

const { t } = useI18n()

const emit = defineEmits<{
  clickKeyword: [keyword: string]
}>()
</script>

<template>
  <PackageTableRow
    v-if="searchResult && !showSkeleton"
    :result="searchResult"
    :columns="activeColumns"
    :index="index"
    :insights="insights || undefined"
    :dependency-key="itemKey"
    :filters="activeFilters"
    :to="packageUrl"
    :link-disabled="!packageUrl"
    @click-keyword="emit('clickKeyword', $event)"
  >
    <template #version="{ version }">
      <TooltipApp
        v-if="outdated"
        class="after:content-[''] after:absolute after:inset-0 after:cursor-help"
        :text="getOutdatedTooltip(outdated, t)"
        position="bottom"
      >
        <button
          type="button"
          :class="versionClass"
          class="relative z-10 inline-flex items-baseline gap-1.5 cursor-help border-0 bg-transparent p-0 appearance-none"
          :aria-label="getOutdatedTooltip(outdated, t)"
        >
          <span class="i-lucide:arrow-up shrink-0 self-end" aria-hidden="true" />
          <span>{{ version }}</span>
        </button>
      </TooltipApp>
      <div v-else class="flex items-center gap-1.5">
        <span>{{ version }}</span>
      </div>
    </template>
    <template #status-indicators="{ insights }">
      <DependenciesStatusIndicators
        :name="item.name"
        :package-name="targetName"
        :dependency-key="itemKey"
        :flags="item.flags"
        v-bind="{ insights }"
        :is-loading="isLoadingData"
      />
    </template>
  </PackageTableRow>

  <!-- Skeleton row -->
  <tr v-else class="border-b border-border relative">
    <!-- Name (always visible) -->
    <td class="py-2 px-3">
      <div class="flex items-center gap-2">
        <NuxtLink
          v-if="packageUrl"
          :to="packageUrl"
          class="row-link font-mono text-sm transition-colors duration-200 inline-flex items-center gap-2 min-w-0 after:content-[''] after:absolute after:inset-0"
          :data-result-index="index"
        >
          <span class="i-simple-icons:npm w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span class="truncate" dir="ltr">{{ item.name }}</span>
        </NuxtLink>
        <span v-else class="font-mono text-sm inline-flex items-center gap-2 min-w-0">
          <span class="i-simple-icons:npm w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span class="truncate" dir="ltr">{{ item.name }}</span>
        </span>
        <DependenciesStatusIndicators
          :name="item.name"
          :package-name="targetName"
          :dependency-key="itemKey"
          :flags="item.flags"
          v-bind="{ insights }"
          :is-loading="isLoadingData"
        />
      </div>
    </td>

    <!-- Version -->
    <td
      v-if="isColumnVisible('version')"
      class="relative py-2 px-3 font-mono text-xs text-fg-subtle"
    >
      <span dir="ltr">{{ item.range }}</span>
    </td>

    <!-- Description -->
    <td
      v-if="isColumnVisible('description')"
      class="py-2 px-3 text-sm text-fg-muted max-w-xs truncate"
    >
      <SkeletonBlock class="h-4 w-48" />
    </td>

    <!-- Downloads -->
    <td
      v-if="isColumnVisible('downloads')"
      class="py-2 px-3 font-mono text-xs text-fg-muted text-end tabular-nums"
    >
      <SkeletonBlock class="h-4 w-16 ms-auto" />
    </td>

    <!-- Updated -->
    <td
      v-if="isColumnVisible('updated')"
      class="py-2 px-3 font-mono text-end text-xs text-fg-muted"
    >
      <SkeletonBlock class="h-4 w-20 ms-auto" />
    </td>

    <!-- Maintainers -->
    <td v-if="isColumnVisible('maintainers')" class="py-2 px-3 text-sm text-fg-muted text-end">
      <SkeletonBlock class="h-4 w-24 ms-auto" />
    </td>

    <!-- Keywords -->
    <td v-if="isColumnVisible('keywords')" class="py-2 px-3 text-end">
      <SkeletonBlock class="h-4 w-32 ms-auto" />
    </td>

    <!-- Security -->
    <td v-if="isColumnVisible('security')" class="py-2 px-3">
      <span class="text-fg-subtle"> - </span>
    </td>
  </tr>
</template>

<style scoped>
.row-link {
  &:focus-visible {
    outline: 2px solid var(--color-fg);
    outline-offset: -2px;
  }
}
</style>
