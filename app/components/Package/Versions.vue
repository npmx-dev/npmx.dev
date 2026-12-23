<script setup lang="ts">
import type { TrustStatus } from 'packumeta'
import type { RouteLocationRaw } from 'vue-router'
import type { ReleaseLine, ReleaseLinesSummary } from '#shared/utils/release-lines'
import { compare, normalizeRange } from 'verkit'
import {
  getAnchorVersion,
  getPrereleaseChannelKey,
  getReleaseLineKey,
  getReleaseLineLabel,
  groupReleaseLines,
  summarizeReleaseLines,
} from '#shared/utils/release-lines'
import { fetchAllPackageVersions } from '~/utils/npm/api'

const props = defineProps<{
  packageName: string
  versions: Record<string, SlimVersion>
  distTags: Record<string, string>
  time: Record<string, string>
  releaseLines?: ReleaseLinesSummary
  selectedVersion?: string
  previewReleasesUrl?: string | null
}>()

const route = useRoute()

/** Prerelease channels ahead of `latest` that get a row of their own */
const MAX_UPCOMING_CHANNELS = 3

/** A version with its metadata */
interface VersionDisplay {
  version: string
  time?: string
  tags?: string[]
  trustStatus?: TrustStatus
  deprecated?: string
}

/** A release line or prerelease channel, shown as its newest version */
interface VersionGroupRow {
  id: string
  label: string
  head: VersionDisplay
  versions: VersionDisplay[]
}

type SectionId = 'older' | 'prereleases'

type VersionBlock =
  | { kind: 'rows'; id: string; rows: VersionGroupRow[] }
  | { kind: 'section'; id: SectionId; label: string; hint?: string; rows: VersionGroupRow[] }

// Build route object for package version link
function versionRoute(version: string): RouteLocationRaw {
  return packageRoute(props.packageName, version)
}

const distributionRoute = computed(() => {
  if (route.name === 'stats') return null
  const version = effectiveCurrentVersion.value || props.distTags.latest
  if (!version) return null
  return packageStatsRoute(props.packageName, version, '#distribution')
})

// Route to the full versions history page
const versionsPageRoute = computed(() => packageVersionsRoute(props.packageName))

// Version to tags lookup (supports multiple tags per version)
const versionToTags = computed(() => buildVersionToTagsMap(props.distTags))

const effectiveCurrentVersion = computed(
  () => props.selectedVersion ?? props.distTags.latest ?? undefined,
)

const hasDistTags = computed(() => Object.keys(props.distTags).length > 0)

// Cached full version list (local to component instance)
const allVersions = shallowRef<PackageVersionInfo[] | null>(null)
const hasLoadedAll = computed(() => allVersions.value !== null)
const hasLoadError = shallowRef(false)
let allVersionsPromise: Promise<PackageVersionInfo[]> | null = null

async function loadAllVersions(): Promise<PackageVersionInfo[]> {
  allVersionsPromise ??= fetchAllPackageVersions(props.packageName).catch(error => {
    allVersionsPromise = null
    hasLoadError.value = true
    throw error
  })
  const versions = await allVersionsPromise
  allVersions.value = versions
  hasLoadError.value = false
  return versions
}

const allVersionsMap = computed(
  () => new Map((allVersions.value ?? []).map(info => [info.version, info])),
)

function toVersionDisplay(version: string): VersionDisplay {
  const info = allVersionsMap.value.get(version)
  const slim = props.versions[version]
  return {
    version,
    time: props.time[version] ?? info?.time,
    tags: versionToTags.value.get(version),
    trustStatus: slim?.trustStatus ?? info?.trustStatus,
    deprecated: slim ? slim.deprecated : info?.deprecated,
  }
}

// Versions known before everything is loaded: dist-tags, recent versions and release line heads
const knownEntries = computed(() => {
  const versions = new Set([...Object.keys(props.versions), ...Object.values(props.distTags)])
  return Array.from(versions, version => ({
    version,
    time: props.time[version],
    deprecated: props.versions[version]?.deprecated,
  }))
})

// The loaded list can lag behind the registry, so versions known from the packument win
const versionEntries = computed(() => {
  if (!allVersions.value) return knownEntries.value
  const { versions } = props
  const loaded = allVersions.value.filter(info => !versions[info.version])
  const loadedVersions = new Set(loaded.map(info => info.version))
  return [...loaded, ...knownEntries.value.filter(entry => !loadedVersions.has(entry.version))]
})

const anchorVersion = computed(() => getAnchorVersion(versionEntries.value, props.distTags))

// ─── Release lines ─────────────────────────────────────────────────────────────

const loadedReleaseLines = computed(() =>
  allVersions.value
    ? groupReleaseLines(versionEntries.value, props.distTags, props.releaseLines?.computedAt)
    : null,
)

const releaseLinesSummary = computed<ReleaseLinesSummary>(() => {
  if (loadedReleaseLines.value) return summarizeReleaseLines(loadedReleaseLines.value)
  return (
    props.releaseLines ??
    summarizeReleaseLines(groupReleaseLines(knownEntries.value, props.distTags))
  )
})

const knownVersionsByLineKey = computed(() => {
  const { splitsZeroMinors } = releaseLinesSummary.value
  const versionsByKey = new Map<string, string[]>()
  for (const { version } of knownEntries.value) {
    const key = getReleaseLineKey(version, splitsZeroMinors)
    if (!key) continue
    const versions = versionsByKey.get(key)
    if (versions) versions.push(version)
    else versionsByKey.set(key, [version])
  }
  for (const versions of versionsByKey.values()) versions.sort((a, b) => compare(b, a))
  return versionsByKey
})

function lineToRow(
  line: Pick<ReleaseLine, 'head' | 'key'> & { versions?: string[] },
): VersionGroupRow {
  const versions = line.versions ?? knownVersionsByLineKey.value.get(line.key) ?? []
  return {
    id: `line:${line.key}`,
    label: getReleaseLineLabel(line.key),
    head: toVersionDisplay(line.head),
    versions: (versions.includes(line.head) ? versions : [line.head, ...versions]).map(
      toVersionDisplay,
    ),
  }
}

const visibleLineRows = computed(() => {
  const loaded = loadedReleaseLines.value
  if (loaded) return loaded.lines.slice(0, loaded.visibleCount).map(lineToRow)
  return releaseLinesSummary.value.lines.map(lineToRow)
})

const olderLineRows = computed(() => {
  const loaded = loadedReleaseLines.value
  if (loaded) return loaded.lines.slice(loaded.visibleCount).map(lineToRow)
  return releaseLinesSummary.value.olderKeys.flatMap(key => {
    const versions = knownVersionsByLineKey.value.get(key)
    const head = versions?.find(version => !props.versions[version]?.deprecated) ?? versions?.[0]
    return head ? [lineToRow({ head, key })] : []
  })
})

const olderLinesHint = computed(() => {
  const { olderKeys } = releaseLinesSummary.value
  const first = olderKeys[0]
  const last = olderKeys.at(-1)
  if (!first || !last) return undefined
  return `${getReleaseLineLabel(first)} – ${getReleaseLineLabel(last)}`
})

// ─── Prerelease channels ───────────────────────────────────────────────────────

const prereleaseChannelRows = computed(() =>
  groupPrereleaseChannels(versionEntries.value, props.distTags).map(channel => ({
    id: `channel:${channel.key}`,
    label: channel.label,
    head: toVersionDisplay(channel.head),
    versions: channel.versions.map(toVersionDisplay),
  })),
)

const isPackageDeprecated = computed(() => {
  const latestVersion = props.distTags.latest
  if (!latestVersion) return false
  return !!props.versions[latestVersion]?.deprecated
})

function isUpcomingHead(version: VersionDisplay): boolean {
  return (
    !!version.tags?.length &&
    (isPackageDeprecated.value || !version.deprecated) &&
    isUpcomingPrerelease(version.version, anchorVersion.value, props.time)
  )
}

// Tagged channels that are ahead of `latest`, like an active `next` or `canary`
const upcomingChannelRows = computed(() => {
  const rows = prereleaseChannelRows.value.flatMap(row => {
    const head = row.versions.find(isUpcomingHead)
    return head ? [{ ...row, head }] : []
  })
  const visibleRows = rows.slice(0, MAX_UPCOMING_CHANNELS)

  // `latest` can be a prerelease itself, which must not end up in the collapsed section
  const latestRow = rows.find(row => row.versions.some(v => v.version === props.distTags.latest))
  if (latestRow && !visibleRows.includes(latestRow)) visibleRows.splice(-1, 1, latestRow)

  return visibleRows
})

const otherChannelRows = computed(() => {
  const upcomingIds = new Set(upcomingChannelRows.value.map(row => row.id))
  return prereleaseChannelRows.value.filter(row => !upcomingIds.has(row.id))
})

const hasOtherPrereleases = computed(() =>
  hasLoadedAll.value
    ? otherChannelRows.value.length > 0
    : releaseLinesSummary.value.prereleaseChannelCount > upcomingChannelRows.value.length,
)

// ─── Semver range filter ───────────────────────────────────────────────────────

const semverFilter = ref('')
const isFilterActive = computed(() => semverFilter.value.trim() !== '')
const isInvalidRange = computed(
  () => isFilterActive.value && normalizeRange(semverFilter.value.trim()) === null,
)

// Load all versions when a valid semver filter is entered
watch(semverFilter, async newFilter => {
  const trimmed = newFilter.trim()
  if (trimmed === '' || hasLoadedAll.value || !normalizeRange(trimmed)) return
  try {
    await loadAllVersions()
  } catch {
    // Silently fail — user can still use the filter with already-known versions
  }
})

const filteredVersionSet = computed(() =>
  filterVersions(
    versionEntries.value.map(entry => entry.version),
    semverFilter.value,
  ),
)

function filterRow(row: VersionGroupRow): VersionGroupRow | null {
  const versions = row.versions.filter(v => filteredVersionSet.value.has(v.version))
  const head = versions[0]
  if (!head) return null
  return { ...row, head, versions }
}

// Every matching line and channel, flattened and expanded while filtering
const filteredRows = computed(() =>
  [
    ...visibleLineRows.value,
    ...olderLineRows.value,
    ...upcomingChannelRows.value,
    ...otherChannelRows.value,
  ]
    .map(filterRow)
    .filter(row => row !== null),
)

const hasNoFilterMatches = computed(() => isFilterActive.value && filteredRows.value.length === 0)

const { t } = useI18n()

const blocks = computed<VersionBlock[]>(() => {
  if (isFilterActive.value) return [{ kind: 'rows', id: 'filtered', rows: filteredRows.value }]

  const result: VersionBlock[] = [{ kind: 'rows', id: 'lines', rows: visibleLineRows.value }]
  if (releaseLinesSummary.value.olderKeys.length > 0) {
    result.push({
      kind: 'section',
      id: 'older',
      label: t('package.versions.older_versions'),
      hint: olderLinesHint.value,
      rows: olderLineRows.value,
    })
  }
  result.push({ kind: 'rows', id: 'upcoming', rows: upcomingChannelRows.value })
  if (hasOtherPrereleases.value) {
    result.push({
      kind: 'section',
      id: 'prereleases',
      label: t('package.versions.prereleases'),
      rows: otherChannelRows.value,
    })
  }
  return result
})

// ─── Expand and collapse ───────────────────────────────────────────────────────

const expandedIds = ref(new Set<string>())
const loadingIds = ref(new Set<string>())

async function toggleExpanded(id: string) {
  if (expandedIds.value.has(id)) {
    expandedIds.value.delete(id)
    return
  }

  if (!hasLoadedAll.value) {
    loadingIds.value.add(id)
    try {
      await loadAllVersions()
    } catch (error) {
      // oxlint-disable-next-line no-console -- error logging
      console.error('Failed to load versions:', error)
    } finally {
      loadingIds.value.delete(id)
    }
  }

  expandedIds.value.add(id)
}

const isListIncomplete = computed(
  () => hasLoadError.value && (isFilterActive.value || expandedIds.value.size > 0),
)

const versionCountsByRowId = computed(() => {
  const { lines = [], taggedChannelVersionCounts = {} } = props.releaseLines ?? {}
  return new Map<string, number>([
    ...lines.map(line => [`line:${line.key}`, line.versionCount] as const),
    ...Object.entries(taggedChannelVersionCounts).map(
      ([key, count]) => [`channel:${key}`, count] as const,
    ),
  ])
})

function canExpandRow(row: VersionGroupRow): boolean {
  if (row.versions.length > 1) return true
  return !hasLoadedAll.value && versionCountsByRowId.value.get(row.id) !== 1
}

function isRowExpanded(row: VersionGroupRow): boolean {
  return isFilterActive.value ? row.versions.length > 1 : expandedIds.value.has(row.id)
}

function getChildVersions(row: VersionGroupRow): VersionDisplay[] {
  return row.versions.filter(v => v.version !== row.head.version)
}

// ─── Current version highlight ─────────────────────────────────────────────────

const currentGroupIds = computed(() => {
  const current = effectiveCurrentVersion.value
  if (!current) return new Set<string>()
  const lineKey = getReleaseLineKey(current, releaseLinesSummary.value.splitsZeroMinors)
  const channelKey = getPrereleaseChannelKey(current)
  return new Set([
    ...(lineKey ? [`line:${lineKey}`] : []),
    ...(channelKey ? [`channel:${channelKey}`] : []),
  ])
})

function rowContainsCurrent(row: VersionGroupRow): boolean {
  return currentGroupIds.value.has(row.id)
}

function sectionContainsCurrent(id: SectionId): boolean {
  if (id === 'older') {
    return releaseLinesSummary.value.olderKeys.some(key => currentGroupIds.value.has(`line:${key}`))
  }
  return (
    [...currentGroupIds.value].some(groupId => groupId.startsWith('channel:')) &&
    !upcomingChannelRows.value.some(rowContainsCurrent)
  )
}
</script>

<template>
  <CollapsibleSection v-if="hasDistTags" :title="$t('package.versions.title')" id="versions">
    <template #actions>
      <div class="flex items-center gap-3">
        <LinkBase
          :to="versionsPageRoute"
          variant="button-secondary"
          class="text-fg-subtle hover:text-fg transition-colors min-w-6 min-h-6 p-1 rounded"
          :aria-label="$t('package.versions.view_all_versions')"
          :title="$t('package.versions.view_all_versions')"
          classicon="i-lucide:history"
          data-testid="view-all-versions-link"
        />
        <LinkBase
          v-if="distributionRoute"
          :to="distributionRoute"
          variant="button-secondary"
          class="text-fg-subtle hover:text-fg transition-colors min-w-6 min-h-6 p-1 rounded"
          :aria-label="$t('package.downloads.community_distribution')"
          :title="$t('package.downloads.community_distribution')"
          classicon="i-lucide:file-stack"
          data-testid="view-distribution-link"
        />
      </div>
    </template>
    <div class="space-y-0.5 min-w-0">
      <!-- Semver range filter -->
      <div>
        <div class="flex items-center gap-2 pb-1 pe-1">
          <InputBase
            v-model="semverFilter"
            type="text"
            :placeholder="$t('package.versions.filter_placeholder')"
            :aria-label="$t('package.versions.filter_placeholder')"
            :aria-invalid="isInvalidRange ? 'true' : undefined"
            :aria-describedby="isInvalidRange ? 'semver-filter-error' : undefined"
            autocomplete="off"
            class="flex-1 min-w-0"
            :class="isInvalidRange ? '!border-red-500' : ''"
            size="sm"
          />
          <TooltipApp interactive position="top">
            <span
              tabindex="0"
              class="group/tooltip block cursor-help shrink-0 -m-2 p-2 -me-1 focus-visible:outline-2 focus-visible:outline-accent/70 rounded"
            >
              <span
                class="block i-lucide:info w-3.5 h-3.5 text-fg-subtle transition-colors group-hover/tooltip:text-fg"
                role="img"
                :aria-label="$t('package.versions.filter_help')"
              />
            </span>
            <template #content>
              <p class="text-xs text-fg-muted">
                <i18n-t keypath="package.versions.filter_tooltip" tag="span">
                  <template #link>
                    <LinkBase :to="`${NPMX_DOCS_SITE}/guide/semver-ranges`">{{
                      $t('package.versions.filter_tooltip_link')
                    }}</LinkBase>
                  </template>
                </i18n-t>
              </p>
            </template>
          </TooltipApp>
        </div>
        <p
          v-if="isInvalidRange"
          id="semver-filter-error"
          class="text-red-500 text-3xs mt-1"
          role="alert"
        >
          {{ $t('package.versions.filter_invalid') }}
        </p>
      </div>

      <p
        v-if="isListIncomplete"
        class="px-1 py-2 text-xs text-fg-muted"
        role="alert"
        data-testid="versions-load-error"
      >
        {{ $t('package.versions.load_error') }}
      </p>

      <!-- No matches message -->
      <div
        v-if="hasNoFilterMatches"
        class="px-1 py-2 text-xs text-fg-subtle"
        role="status"
        aria-live="polite"
      >
        {{ $t('package.versions.no_matches') }}
      </div>

      <template v-for="block in blocks" :key="block.id">
        <!-- Collapsed section toggle (older release lines, prereleases) -->
        <div v-if="block.kind === 'section'" class="p-1">
          <button
            type="button"
            class="cursor-pointer group/version-row flex items-center gap-2 text-start rounded-sm w-full"
            :class="sectionContainsCurrent(block.id) ? 'bg-bg-subtle' : ''"
            :aria-expanded="expandedIds.has(block.id)"
            :data-testid="`${block.id}-section-button`"
            @click="toggleExpanded(block.id)"
          >
            <span
              class="size-5 -me-1 flex items-center justify-center text-fg-subtle hover:text-fg transition-colors"
            >
              <span
                v-if="loadingIds.has(block.id)"
                class="i-svg-spinners:ring-resize w-3 h-3"
                data-testid="loading-spinner"
                aria-hidden="true"
              />
              <span
                v-else
                class="w-3 h-3 transition-transform duration-200 rtl-flip"
                :class="
                  expandedIds.has(block.id) ? 'i-lucide:chevron-down' : 'i-lucide:chevron-right'
                "
                aria-hidden="true"
              />
            </span>
            <span
              class="text-xs text-fg-muted py-1.5 group-hover/version-row:text-fg transition-colors"
            >
              {{ block.label }}
              <span v-if="block.hint" dir="ltr" class="text-fg-subtle">({{ block.hint }})</span>
            </span>
          </button>
        </div>

        <div
          v-if="block.kind === 'rows' || expandedIds.has(block.id)"
          :class="
            block.kind === 'section'
              ? 'ms-4 ps-2 border-is border-border space-y-0.5'
              : 'space-y-0.5'
          "
          :data-testid="block.kind === 'section' ? `${block.id}-section` : undefined"
        >
          <div v-for="row in block.rows" :key="row.id" data-testid="version-group-row">
            <div
              class="flex items-center gap-2 pe-2 relative group/version-row hover:bg-bg-subtle focus-within:bg-bg-subtle transition-colors duration-200 rounded-lg"
              :class="[
                rowContainsCurrent(row) ? 'bg-bg-subtle' : '',
                block.kind === 'rows' ? 'px-1' : '',
              ]"
            >
              <!-- Expand button (only if there are more versions to show) -->
              <button
                v-if="canExpandRow(row)"
                type="button"
                class="cursor-pointer size-5 -me-1 flex items-center justify-center text-fg-subtle hover:text-fg transition-colors rounded-sm relative z-10"
                :aria-expanded="isRowExpanded(row)"
                :aria-label="
                  isRowExpanded(row)
                    ? $t('package.versions.collapse', { tag: row.label })
                    : $t('package.versions.expand', { tag: row.label })
                "
                data-testid="tag-expand-button"
                @click="toggleExpanded(row.id)"
              >
                <span
                  v-if="loadingIds.has(row.id)"
                  class="i-svg-spinners:ring-resize w-3 h-3"
                  data-testid="loading-spinner"
                  aria-hidden="true"
                />
                <span
                  v-else
                  class="size-3 transition-transform duration-200 rtl-flip"
                  :class="isRowExpanded(row) ? 'i-lucide:chevron-down' : 'i-lucide:chevron-right'"
                  aria-hidden="true"
                />
              </button>
              <span v-else class="w-5 -me-1 shrink-0" />

              <!-- Version info -->
              <div class="flex-1 py-1.5 min-w-0 flex gap-2 justify-between items-center">
                <div class="overflow-hidden">
                  <LinkBase
                    :to="versionRoute(row.head.version)"
                    block
                    class="after:absolute after:inset-0 after:content-['']"
                    :class="[
                      block.kind === 'rows' ? 'text-sm' : 'text-xs',
                      row.head.deprecated
                        ? 'text-red-800 group-hover/version-row:text-red-700 dark:text-red-400 dark:group-hover/version-row:text-red-300'
                        : undefined,
                    ]"
                    :title="
                      row.head.deprecated
                        ? $t('package.versions.deprecated_title', { version: row.head.version })
                        : row.head.version
                    "
                    :classicon="row.head.deprecated ? 'i-lucide:octagon-alert' : undefined"
                  >
                    <span dir="ltr" class="block truncate">
                      {{ row.head.version }}
                    </span>
                  </LinkBase>
                  <div
                    v-if="row.head.tags?.length"
                    class="flex items-center gap-1 mt-0.5 flex-wrap relative z-10"
                  >
                    <span
                      v-for="tag in row.head.tags"
                      :key="tag"
                      class="font-semibold uppercase tracking-wide truncate"
                      :class="[
                        block.kind === 'rows' ? 'text-4xs' : 'text-5xs max-w-[120px]',
                        tag === 'latest' ? 'text-accent' : 'text-fg-subtle',
                      ]"
                      :title="tag"
                    >
                      {{ tag }}
                    </span>
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0 relative z-10">
                  <DateTime
                    v-if="row.head.time"
                    :datetime="row.head.time"
                    year="numeric"
                    month="short"
                    day="numeric"
                    class="text-fg-subtle"
                    :class="block.kind === 'rows' ? 'text-xs' : 'text-3xs'"
                  />
                  <StagedPublishBadge
                    v-if="row.head.trustStatus?.stagedPublish"
                    compact
                    class="relative z-10"
                  />
                  <ProvenanceBadge
                    v-if="row.head.trustStatus?.provenance"
                    :package-name="packageName"
                    :version="row.head.version"
                    compact
                    :linked="false"
                  />
                </div>
              </div>
            </div>

            <!-- Expanded versions -->
            <div
              v-if="isRowExpanded(row)"
              class="ms-4 ps-2 border-is border-border space-y-0.5 pe-2"
            >
              <div
                v-for="v in getChildVersions(row)"
                :key="v.version"
                class="py-1 relative group/version-row hover:bg-bg-elevated/20 focus-within:bg-bg-elevated/20 transition-colors duration-200"
                :class="v.version === effectiveCurrentVersion ? 'bg-bg-elevated/20 rounded' : ''"
              >
                <div class="flex items-center justify-between gap-2">
                  <LinkBase
                    :to="versionRoute(v.version)"
                    block
                    class="text-xs min-w-0 after:absolute after:inset-0 after:content-['']"
                    :class="
                      v.deprecated
                        ? 'text-red-800 group-hover/version-row:text-red-700 dark:text-red-400 dark:group-hover/version-row:text-red-300'
                        : undefined
                    "
                    :title="
                      v.deprecated
                        ? $t('package.versions.deprecated_title', { version: v.version })
                        : v.version
                    "
                    :classicon="v.deprecated ? 'i-lucide:octagon-alert' : undefined"
                  >
                    <span dir="ltr" class="block truncate">
                      {{ v.version }}
                    </span>
                  </LinkBase>
                  <div class="flex items-center gap-2 shrink-0 relative z-10">
                    <DateTime
                      v-if="v.time"
                      :datetime="v.time"
                      class="text-3xs text-fg-subtle"
                      year="numeric"
                      month="short"
                      day="numeric"
                    />
                    <StagedPublishBadge
                      v-if="v.trustStatus?.stagedPublish"
                      compact
                      class="relative z-10"
                    />
                    <ProvenanceBadge
                      v-if="v.trustStatus?.provenance"
                      :package-name="packageName"
                      :version="v.version"
                      compact
                      :linked="false"
                    />
                  </div>
                </div>
                <div v-if="v.tags?.length" class="flex items-center gap-1 mt-0.5 relative z-10">
                  <span
                    v-for="tag in v.tags"
                    :key="tag"
                    class="text-5xs font-semibold uppercase tracking-wide truncate max-w-[120px]"
                    :class="tag === 'latest' ? 'text-accent' : 'text-fg-subtle'"
                    :title="tag"
                  >
                    {{ tag }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>

      <div
        v-if="previewReleasesUrl"
        class="mt-2 border-t border-border/70 pt-2 px-1 text-xs text-fg-muted"
      >
        <LinkBase :to="previewReleasesUrl" data-testid="preview-releases-link">
          {{ $t('package.versions.preview_releases') }}
        </LinkBase>
      </div>
    </div>
  </CollapsibleSection>
</template>
