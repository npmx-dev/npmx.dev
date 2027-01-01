<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { CACHE_CONTROL_PAGE_DAY, CACHE_CONTROL_PAGE_TAG } from '#shared/utils/constants'
import { isExactVersion } from '#shared/utils/npm'

definePageMeta({
  name: 'diff',
  path: '/diff/:org?/:packageName/v/:versionRange',
  alias: ['/diff/:packageName/v/:versionRange'],
})

const route = useRoute('diff')

// Derive package name from typed route params
// /diff/nuxt/v/4.0.0...4.2.0           → org: undefined, packageName: "nuxt"
// /diff/@nuxt/kit/v/1.0.0...2.0.0      → org: "@nuxt", packageName: "kit"
const packageName = computed(() =>
  route.params.org ? `${route.params.org}/${route.params.packageName}` : route.params.packageName,
)

// Parse version range from the typed param (from...to)
const versionRange = computed(() => {
  const parts = route.params.versionRange.split('...')
  if (parts.length !== 2) return null
  return { from: parts[0]!, to: parts[1]! }
})

const fromVersion = computed(() => versionRange.value?.from ?? '')
const toVersion = computed(() => versionRange.value?.to ?? '')

if (fromVersion.value && toVersion.value) {
  usePageCacheControl(
    isExactVersion(fromVersion.value) && isExactVersion(toVersion.value)
      ? CACHE_CONTROL_PAGE_DAY
      : CACHE_CONTROL_PAGE_TAG,
  )
}

const router = useRouter()
const { data: pkg } = usePackage(packageName)
const { versions: commandPaletteVersions, ensureLoaded: ensureCommandPaletteVersionsLoaded } =
  useCommandPalettePackageVersions(packageName)

const commandPalettePackageContext = computed(() => {
  const packageData = pkg.value
  if (!packageData) return null

  return {
    packageName: packageData.name,
    resolvedVersion: fromVersion.value || packageData['dist-tags']?.latest || null,
    latestVersion: packageData['dist-tags']?.latest ?? null,
    versions: commandPaletteVersions.value ?? Object.keys(packageData.versions ?? {}),
  }
})

useCommandPalettePackageContext(commandPalettePackageContext, {
  onOpen: ensureCommandPaletteVersionsLoaded,
})
useCommandPalettePackageCommands(commandPalettePackageContext)

const { data: compare, status: compareStatus } = useFetch<CompareResponse>(
  () => `/api/registry/compare/${packageName.value}/v/${fromVersion.value}...${toVersion.value}`,
  {
    immediate: !!versionRange.value,
    timeout: 15000,
  },
)

const manualSelection = ref<FileChange | null>(null)
const fileFilter = ref<'all' | 'added' | 'removed' | 'modified'>('all')
const sidebarId = useId()

const allChanges = computed(() => {
  if (!compare.value) return []
  return [
    ...compare.value.files.added,
    ...compare.value.files.removed,
    ...compare.value.files.modified,
  ].sort((a, b) => a.path.localeCompare(b.path))
})

// Derive selected file: manual selection takes priority, then ?file= query param.
// Using a computed ensures the query-param file is resolved during SSR without
// needing a watcher (which may not re-run before SSR rendering completes).
const selectedFile = computed<FileChange | null>({
  get: () => {
    if (manualSelection.value) return manualSelection.value
    const filePath = route.query.file
    if (!filePath || !compare.value) return null
    return allChanges.value.find(f => f.path === filePath) ?? null
  },
  set: file => {
    manualSelection.value = file
  },
})

if (import.meta.client) {
  watch(
    selectedFile,
    file => {
      const query = { ...route.query }
      if (file?.path) query.file = file.path
      else delete query.file
      router.replace({ query })
    },
    { deep: false },
  )
}

const groupedDeps = computed(() => {
  if (!compare.value?.dependencyChanges) return new Map()

  const groups = new Map<string, typeof compare.value.dependencyChanges>()
  for (const change of compare.value.dependencyChanges) {
    const existing = groups.get(change.section) ?? []
    existing.push(change)
    groups.set(change.section, existing)
  }
  return groups
})
// Keep latestVersion for comparison (to show "(latest)" badge)
const latestVersionDetailed = computed(() => {
  if (!pkg.value) return null
  const latestTag = pkg.value['dist-tags']?.latest
  if (!latestTag) return null
  return pkg.value.versions[latestTag] ?? null
})

function diffVersionUrlPattern(from: string, to: string) {
  const { org, packageName: name } = route.params
  return `/diff/${org ? `${org}/` : ''}${name}/v/${from}...${to}`
}

const fromVersionUrlPattern = computed(() => diffVersionUrlPattern('{version}', toVersion.value))
const toVersionUrlPattern = computed(() => diffVersionUrlPattern(fromVersion.value, '{version}'))

function fromVersionRoute(version: string): RouteLocationRaw {
  return diffRoute(packageName.value, version, toVersion.value)
}

useCommandPaletteVersionCommands(commandPalettePackageContext, fromVersionRoute)

useSeoMeta({
  title: () => {
    if (fromVersion.value && toVersion.value) {
      return `Compare ${packageName.value} ${fromVersion.value}...${toVersion.value} - npmx`
    }
    return `Compare - ${packageName.value} - npmx`
  },
  description: () =>
    `Compare changes between ${packageName.value} versions ${fromVersion.value} and ${toVersion.value}`,
})
</script>

<template>
  <main class="flex-1 flex flex-col min-h-0">
    <PackageHeader
      :pkg="pkg"
      :resolved-version="fromVersion"
      :display-version="pkg?.requestedVersion"
      :latest-version="latestVersionDetailed"
      :version-url-pattern="fromVersionUrlPattern"
      page="diff"
    />

    <!-- Error: invalid route -->
    <div v-if="!versionRange" class="container py-20 text-center">
      <i18n-t keypath="compare.version_invalid_url_format.hint" tag="p" class="text-fg-muted mb-4">
        <code class="font-mono text-sm"
          >/diff/{{ packageName }}/v/{{
            $t('compare.version_invalid_url_format.from_version')
          }}...{{ $t('compare.version_invalid_url_format.to_version') }}</code
        >
      </i18n-t>
      <NuxtLink :to="packageRoute(packageName)" prefetch-on="interaction" class="btn">{{
        $t('compare.version_back_to_package')
      }}</NuxtLink>
    </div>

    <!-- Loading state -->
    <div v-else-if="compareStatus === 'pending'" class="container py-20 text-center">
      <div class="i-svg-spinners-ring-resize w-8 h-8 mx-auto text-fg-muted" />
      <p class="mt-4 text-fg-muted">{{ $t('compare.comparing_versions_label') }}</p>
    </div>

    <!-- Error state -->
    <div v-else-if="compareStatus === 'error'" class="container py-20 text-center" role="alert">
      <p class="text-fg-muted mb-4">{{ $t('compare.version_error_message') }}</p>
      <NuxtLink :to="packageRoute(packageName)" prefetch-on="interaction" class="btn">{{
        $t('compare.version_back_to_package')
      }}</NuxtLink>
    </div>

    <!-- Comparison content -->
    <div v-else-if="compare" class="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
      <BaseSidebar
        hideOnRouteChange
        class="md:flex w-80 bg-bg-subtle flex-col min-h-0 max-w-[85vw]"
        :id="sidebarId"
        #default="{ hide, isPopover }"
      >
        <div class="flex items-center justify-between gap-2 py-2 px-4" v-if="isPopover">
          <div class="text-xs font-mono text-fg-muted flex items-center gap-2">
            <span class="flex items-center gap-1">
              <span class="text-green-700 dark:text-green-400"
                >+{{ compare.stats.filesAdded }}</span
              >
              <span class="text-fg-subtle">/</span>
              <span class="text-red-700 dark:text-red-400">-{{ compare.stats.filesRemoved }}</span>
              <span class="text-fg-subtle">/</span>
              <span class="text-yellow-700 dark:text-yellow-400"
                >~{{ compare.stats.filesModified }}</span
              >
            </span>
            <span class="text-fg-subtle">•</span>
            <span>{{
              $t('compare.files_count', { count: allChanges.length }, allChanges.length)
            }}</span>
          </div>
          <button
            type="button"
            class="text-fg-muted hover:text-fg transition-colors"
            :aria-label="$t('compare.close_files_panel')"
            @click="hide()"
          >
            <span class="i-lucide:x w-5 h-5" />
          </button>
        </div>
        <div v-if="pkg?.versions && pkg?.['dist-tags']" class="px-3 py-2 border-b border-border">
          <p class="text-xs font-medium text-fg mb-1 flex items-center gap-1.5">
            <span class="block i-lucide-git-compare-arrows w-3.5 h-3.5" />
            {{ $t('compare.version_selector_title') }}
          </p>
          <VersionSelector
            :package-name="packageName"
            :current-version="toVersion"
            :versions="pkg.versions"
            :dist-tags="pkg['dist-tags']"
            :url-pattern="toVersionUrlPattern"
          />
        </div>
        <DiffSidebarPanel
          :compare="compare"
          :grouped-deps="groupedDeps"
          :all-changes="allChanges"
          v-model:selected-file="selectedFile"
          v-model:file-filter="fileFilter"
          @file-select="selectedFile = $event"
        />
      </BaseSidebar>

      <!-- Right side -->
      <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
        <!-- Mobile summary bar -->
        <div
          class="md:hidden border-b border-border bg-bg-subtle px-4 py-3 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-2 text-2xs font-mono text-fg-muted">
            <span class="flex items-center gap-1">
              <span class="text-green-500">+{{ compare.stats.filesAdded }}</span>
              <span class="text-fg-subtle">/</span>
              <span class="text-red-500">-{{ compare.stats.filesRemoved }}</span>
              <span class="text-fg-subtle">/</span>
              <span class="text-yellow-500">~{{ compare.stats.filesModified }}</span>
            </span>
            <span class="text-fg-subtle">•</span>
            <span>{{
              $t('compare.files_count', { count: allChanges.length }, allChanges.length)
            }}</span>
          </div>
          <button
            type="button"
            class="px-2 py-1 inline-flex items-center gap-1.5 font-mono text-xs bg-bg-muted border border-border rounded text-fg-muted hover:text-fg hover:border-border-hover transition-colors"
            :popovertarget="sidebarId"
          >
            <!-- @click="mobileDrawerOpen = true" -->
            <span class="i-lucide:file-text w-3.5 h-3.5" />
            {{ $t('compare.files_button') }}
          </button>
        </div>

        <!-- Diff viewer -->
        <div class="flex-1 overflow-hidden bg-bg-subtle">
          <DiffViewerPanel
            v-if="selectedFile"
            :package-name="packageName"
            :from-version="fromVersion"
            :to-version="toVersion"
            :file="selectedFile"
          />
          <div v-else class="h-full flex items-center justify-center text-center p-8">
            <div>
              <span class="i-lucide:file-text w-16 h-16 mx-auto text-fg-subtle/50 block mb-4" />
              <p class="text-fg-muted">{{ $t('compare.select_file_prompt') }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>
