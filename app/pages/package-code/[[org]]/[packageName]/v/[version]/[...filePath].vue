<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { CommandPaletteContextCommandInput } from '~/types/command-palette'

// Maximum file size we'll try to load (500KB) - must match server
const MAX_FILE_SIZE = 500 * 1024

definePageMeta({
  name: 'code',
  path: '/package-code/:org?/:packageName/v/:version/:filePath(.*)?',
  alias: [
    '/package-code/:org?/:packageName',
    '/package/code/:org?/:packageName/v/:version/:filePath(.*)?',
    '/package/code/:packageName/v/:version/:filePath(.*)?',
    // '/code/@:org?/:packageName/v/:version/:filePath(.*)?',
  ],
  scrollMargin: 160,
  // needed to keep the file-tree in-place when navigating files (otherwise the filetree scroll position snaps to the top)
  // changing the version (or org/packageName for that matter) causes a re-render
  key: route => {
    const { org, packageName, version } = route.params as {
      org?: string
      packageName: string
      version: string
    }
    return `/package-code/${org ?? ''}/${packageName}/v/${version}`
  },
})

const route = useRoute('code')
const router = useRouter()

const mobileFileTreeRef = useTemplateRef('mobileFileTreeRef')

const { codeContainerFull } = useCodeContainer()

// Parse package name, version, and file path from URL
// Patterns:
//   /code/nuxt/v/4.2.0 → packageName: "nuxt", version: "4.2.0", filePath: null (show tree)
//   /code/nuxt/v/4.2.0/src/index.ts → packageName: "nuxt", version: "4.2.0", filePath: "src/index.ts"
//   /code/@nuxt/kit/v/1.0.0 → packageName: "@nuxt/kit", version: "1.0.0", filePath: null
const parsedRoute = computed(() => {
  const packageName = route.params.org
    ? `${route.params.org}/${route.params.packageName}`
    : route.params.packageName
  const version = route.params.version
  const filePath = route.params.filePath || null

  return { packageName, version, filePath }
})

const packageName = computed(() => parsedRoute.value.packageName)
const version = computed(() => parsedRoute.value.version)
const filePathOrig = computed(() => parsedRoute.value.filePath)
const filePath = computed(() => parsedRoute.value.filePath?.replace(/\/$/, ''))

// Navigation helper - build URL for a path
function getCodeUrl(args: {
  org?: string
  packageName: string
  version: string
  filePath?: string
}): string {
  const base = args.org
    ? `/package-code/${args.org}/${args.packageName}/v/${args.version}`
    : `/package-code/${args.packageName}/v/${args.version}`
  return args.filePath ? `${base}/${args.filePath}` : base
}

// Fetch package data for version list
const packageRequest = usePackage(packageName, null, { lazy: false, server: false })
const { data: pkg } = packageRequest
const { versions: commandPaletteVersions, ensureLoaded: ensureCommandPaletteVersionsLoaded } =
  useCommandPalettePackageVersions(packageName)

if (import.meta.client) {
  watch(
    [version, () => pkg.value?.['dist-tags']?.latest, packageName],
    ([currentVersion, latest, name]) => {
      if (!currentVersion && latest && name) {
        router.replace({
          path: getCodeUrl({
            org: route.params.org,
            packageName: route.params.packageName,
            version: latest,
          }),
          query: route.query,
          hash: route.hash,
        })
      }
    },
    { immediate: true },
  )
}

const commandPalettePackageContext = computed(() => {
  const packageData = pkg.value
  if (!packageData) return null

  return {
    packageName: packageData.name,
    resolvedVersion: version.value ?? packageData['dist-tags']?.latest ?? null,
    latestVersion: packageData['dist-tags']?.latest ?? null,
    versions: commandPaletteVersions.value ?? Object.keys(packageData.versions ?? {}),
  }
})

useCommandPalettePackageContext(commandPalettePackageContext, {
  onOpen: ensureCommandPaletteVersionsLoaded,
})
useCommandPalettePackageCommands(commandPalettePackageContext)

// URL pattern for version selector - includes file path if present
const versionUrlPattern = computed(() =>
  getCodeUrl({
    org: route.params.org,
    packageName: route.params.packageName,
    version: '{version}',
    filePath: filePath.value,
  }),
)

function codeVersionRoute(nextVersion: string): RouteLocationRaw {
  return getCodeUrl({
    org: route.params.org,
    packageName: route.params.packageName,
    version: nextVersion,
    filePath: filePath.value,
  })
}

useCommandPaletteVersionCommands(commandPalettePackageContext, codeVersionRoute)

// Fetch file tree
const filesBaseUrl = computed(() => `/api/registry/files/${packageName.value}/v/${version.value}`)
const initialExpandDir = getInitialExpandDir(filePathOrig.value)

const loadingDirs = shallowRef(new Set<string>())
const inFlightDirRequests = new Map<string, Promise<void>>()
const failedPathLoads = new Map<string, 'not-found' | 'error'>()
const isLoadingPath = shallowRef(false)
const pathLoadError = shallowRef(false)

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  return (
    (error as { statusCode?: number; status?: number }).statusCode ??
    (error as { status?: number }).status
  )
}

async function fetchInitialFileTree(): Promise<PackageFileTreeResponse> {
  let response: PackageFileTreeWireResponse

  try {
    response = await $fetch<PackageFileTreeWireResponse>(
      filesBaseUrl.value,
      initialExpandDir ? { query: { expand: initialExpandDir } } : {},
    )
  } catch (error: unknown) {
    if (!initialExpandDir || getErrorStatus(error) !== 404) {
      throw error
    }
    failedPathLoads.set(`expand:${initialExpandDir}`, 'not-found')
    response = await $fetch<PackageFileTreeWireResponse>(filesBaseUrl.value)
  }

  return {
    package: response.package,
    version: response.version,
    default: response.default,
    tree: hydrateFileTree(response.tree),
  }
}

const treeRequest = useAsyncData<PackageFileTreeResponse>(
  `file-tree:${packageName.value}@${version.value}:${initialExpandDir ?? ''}`,
  fetchInitialFileTree,
  {
    immediate: !!version.value,
    server: false,
  },
)
const { data: fileTree, status: treeStatus } = treeRequest

// The page is rendered client-side only: wait for data on the first render to avoid layout shift.
if (useNuxtApp().isHydrating && version.value) {
  await Promise.all([packageRequest, treeRequest])
}

function setDirLoading(dirPath: string, loading: boolean) {
  const next = new Set(loadingDirs.value)
  if (loading) {
    next.add(dirPath)
  } else {
    next.delete(dirPath)
  }
  loadingDirs.value = next
}

async function loadDirectory(dirPath: string): Promise<void> {
  if (!fileTree.value) return
  const key = `dir:${dirPath}`
  const existing = inFlightDirRequests.get(key)
  if (existing) return existing

  setDirLoading(dirPath, true)
  const request = $fetch<PackageFileTreeWireResponse>(filesBaseUrl.value, {
    query: { dir: dirPath },
  })
    .then(res => {
      if (!fileTree.value) return
      const children = hydrateFileTree(res.tree, dirPath)
      fileTree.value = {
        ...fileTree.value,
        tree: attachDirectoryChildren(fileTree.value.tree, dirPath, children),
      }
    })
    .finally(() => {
      inFlightDirRequests.delete(key)
      setDirLoading(dirPath, false)
    })

  inFlightDirRequests.set(key, request)
  return request
}

async function expandDirectory(dirPath: string): Promise<void> {
  if (!fileTree.value) return
  const key = `expand:${dirPath}`
  const existing = inFlightDirRequests.get(key)
  if (existing) return existing

  const request = $fetch<PackageFileTreeWireResponse>(filesBaseUrl.value, {
    query: { expand: dirPath },
  })
    .then(res => {
      if (!fileTree.value) return
      const incoming = hydrateFileTree(res.tree)
      fileTree.value = {
        ...fileTree.value,
        tree: mergeFileTrees(fileTree.value.tree, incoming),
      }
    })
    .finally(() => {
      inFlightDirRequests.delete(key)
    })

  inFlightDirRequests.set(key, request)
  return request
}

function handleExpandDir(dirPath: string) {
  failedPathLoads.delete(`dir:${dirPath}`)
  void loadDirectory(dirPath).catch(() => {
    useFileTreeState(getCurrentCodeUrlWithPath()).collapseDir(dirPath)
  })
}

function sliceKey(missing: MissingDirectoryFetch): string {
  return `${missing.mode}:${missing.dirPath}`
}

function nextMissingSlice(pathOrig: string): MissingDirectoryFetch | null {
  const tree = fileTree.value?.tree
  if (!tree) return null
  const missing = resolveMissingDirectoryFetch(tree, pathOrig)
  return missing && !failedPathLoads.has(sliceKey(missing)) ? missing : null
}

async function loadMissingPath(pathOrig: string): Promise<void> {
  isLoadingPath.value = true
  pathLoadError.value = false
  const attempted = new Set<string>()
  let attemptKey: string | null = null

  try {
    let missing = nextMissingSlice(pathOrig)
    while (missing && !attempted.has(sliceKey(missing))) {
      attemptKey = sliceKey(missing)
      attempted.add(attemptKey)
      await (missing.mode === 'dir'
        ? loadDirectory(missing.dirPath)
        : expandDirectory(missing.dirPath))
      missing = nextMissingSlice(pathOrig)
    }
  } catch (error: unknown) {
    const kind = getErrorStatus(error) === 404 ? 'not-found' : 'error'
    if (attemptKey) failedPathLoads.set(attemptKey, kind)
    if (filePathOrig.value === pathOrig) pathLoadError.value = kind === 'error'
  } finally {
    if (filePathOrig.value === pathOrig) isLoadingPath.value = false
  }
}

function retryPathLoad() {
  const pathOrig = filePathOrig.value
  const tree = fileTree.value?.tree
  if (!pathOrig || !tree) return

  const missing = resolveMissingDirectoryFetch(tree, pathOrig)
  if (!missing) {
    pathLoadError.value = false
    return
  }
  failedPathLoads.delete(sliceKey(missing))
  void loadMissingPath(pathOrig)
}

watch(
  () => [filePathOrig.value, fileTree.value?.tree] as const,
  ([pathOrig, tree], previous) => {
    if (!pathOrig || !tree) {
      isLoadingPath.value = false
      pathLoadError.value = false
      return
    }

    const missing = resolveMissingDirectoryFetch(tree, pathOrig)
    if (!missing) {
      isLoadingPath.value = false
      pathLoadError.value = false
      return
    }

    const attemptKey = sliceKey(missing)
    if (previous?.[0] !== pathOrig && failedPathLoads.get(attemptKey) === 'error') {
      failedPathLoads.delete(attemptKey)
    }

    const priorFailure = failedPathLoads.get(attemptKey)
    if (priorFailure) {
      isLoadingPath.value = false
      pathLoadError.value = priorFailure === 'error'
      return
    }

    void loadMissingPath(pathOrig)
  },
  { immediate: true },
)

const currentNode = computed(() => {
  if (!fileTree.value?.tree || !filePathOrig.value) return null
  return findTreeNode(fileTree.value.tree, filePathOrig.value)
})

const isViewingFile = computed<boolean>(() => currentNode.value?.type === 'file')

// Estimate binary file based on MIME type and the detected source language
const isBinaryFile = computed<boolean>(() => {
  if (!isViewingFile.value) return false

  const contentType = fileContent.value?.contentType
  if (!contentType) return false
  return isBinaryContentType(contentType, fileContent.value?.language)
})

const isFileTooLarge = computed<boolean>(() => {
  if (!isViewingFile.value) return false

  const size = currentNode.value?.size
  return size !== undefined && size > MAX_FILE_SIZE
})

// Fetch file content when a file is selected (and not too large)
const fileContentUrl = computed<string | null>(() => {
  // Don't fetch if no file path, file tree not loaded, file is too large, or it's a directory
  if (!filePath.value || !fileTree.value || isFileTooLarge.value || !isViewingFile.value) {
    return null
  }
  return `/api/registry/file/${packageName.value}/v/${version.value}/${filePath.value}`
})

const {
  data: fileContent,
  status: fileStatus,
  execute: fetchFileContent,
  clear: clearFileContent,
} = useFetch<PackageFileContentResponse>(() => fileContentUrl.value!, {
  immediate: false,
  watch: false,
})

// Loading skeleton state
const isLoading = computed<boolean>(() => {
  if (!isViewingFile.value) {
    return isLoadingPath.value || (treeStatus.value !== 'success' && treeStatus.value !== 'error')
  }

  if (isFileTooLarge.value) return false

  return !fileStatus.value || fileStatus.value === 'pending' || fileStatus.value === 'idle'
})

function toggleMobileTreeDrawer(): void {
  mobileFileTreeRef.value?.toggle()
}

watch(
  fileContentUrl,
  url => {
    clearFileContent()
    if (url) fetchFileContent()
  },
  { immediate: true },
)

// Track hash manually since we update it via history API to avoid scroll
const currentHash = shallowRef('')
const anchorLine = shallowRef<number | null>(null)

onMounted(() => {
  currentHash.value = window.location.hash
})

// External navigation (back/forward) replaces the selection, so the old anchor no longer applies
useEventListener('popstate', () => {
  anchorLine.value = null
  currentHash.value = window.location.hash
})

// Also sync when route changes (e.g., navigating to a different file)
watch(
  () => route.hash,
  hash => {
    anchorLine.value = null
    currentHash.value = hash
  },
)

// Line number handling from hash
const selectedLines = computed(() => {
  const hash = currentHash.value
  if (!hash) return null

  // Parse #L10 or #L10-L20
  const match = hash.match(/^#L(\d+)(?:-L(\d+))?$/)
  if (!match) return null

  const start = parseInt(match[1] ?? '0', 10)
  const end = match[2] ? parseInt(match[2], 10) : start

  return { start, end }
})

// Scroll to selected line only on initial load or file change (not on click)
const shouldScrollOnHashChange = shallowRef(true)

function scrollToLine() {
  if (!shouldScrollOnHashChange.value) return
  if (!selectedLines.value) return
  const lineEl = document.getElementById(`L${selectedLines.value.start}`)
  if (lineEl) {
    lineEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

// Scroll on file content load (initial or file change)
watch(fileContent, () => {
  shouldScrollOnHashChange.value = true
  nextTick(scrollToLine)
})

// Navigation helper - build URL for a path
function getCurrentCodeUrlWithPath(path?: string): string {
  return getCodeUrl({
    ...route.params,
    filePath: path,
  })
}

// Line number click handler - update URL hash without scrolling
function handleLineClick(lineNum: number, event: MouseEvent) {
  let newHash: string
  if (event.shiftKey && selectedLines.value) {
    // Shift+click: select range
    const anchor = anchorLine.value ?? selectedLines.value.start
    const start = Math.min(anchor, lineNum)
    const end = Math.max(anchor, lineNum)
    newHash = `#L${start}-L${end}`
  } else {
    // Single click: select line
    anchorLine.value = lineNum
    newHash = `#L${lineNum}`
  }

  // Don't scroll when user clicks - only scroll on initial load
  shouldScrollOnHashChange.value = false

  // Update URL without triggering scroll - use history API directly
  const url = new URL(window.location.href)
  url.hash = newHash
  window.history.replaceState(history.state, '', url.toString())

  // Update our reactive hash tracker
  currentHash.value = newHash
}

// Copy link to current line(s)
const { copy: copyPermalink } = useClipboard({ copiedDuring: 2000 })
function copyPermalinkUrl() {
  const url = new URL(window.location.href)
  copyPermalink(url.toString())
}

const { copy: copyFileContent } = useClipboard({
  source: () => fileContent.value?.content || '',
  copiedDuring: 2000,
})

// Canonical URL for this code page
const canonicalUrl = computed(() => `https://npmx.dev${getCodeUrl(route.params)}`)

const markdownViewMode = shallowRef<'preview' | 'code'>('preview')

const bytesFormatter = useBytesFormatter()

// Keep latestVersion for comparison (to show "(latest)" badge)
const latestVersion = computed(() => {
  if (!pkg.value) return null
  const latestTag = pkg.value['dist-tags']?.latest
  if (!latestTag) return null
  return pkg.value.versions[latestTag] ?? null
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
})

useSeoMeta({
  title: () => {
    if (filePath.value) {
      return `${filePath.value} - ${packageName.value}@${version.value} - npmx`
    }
    return `Code - ${packageName.value}@${version.value} - npmx`
  },
  ogTitle: () => {
    if (filePath.value) {
      return `${filePath.value} - ${packageName.value}@${version.value} - npmx`
    }
    return `Code - ${packageName.value}@${version.value} - npmx`
  },
  description: () => `Browse source code for ${packageName.value}@${version.value}`,
  ogDescription: () => `Browse source code for ${packageName.value}@${version.value}`,
})

if (import.meta.server) {
  defineOgImage(
    'Package.takumi',
    { name: () => packageName.value, version: () => version.value, variant: 'download-chart' },
    { alt: () => `npm package ${packageName.value} download chart and stats` },
  )
}

useCommandPaletteContextCommands(
  computed((): CommandPaletteContextCommandInput[] => {
    if (!isViewingFile.value) return []

    const commands: CommandPaletteContextCommandInput[] = []

    if (filePath.value) {
      commands.push({
        id: 'code-open-raw',
        group: 'links',
        label: $t('code.view_raw'),
        keywords: [packageName.value, filePath.value],
        iconClass: 'i-lucide:file-output',
        href: `https://cdn.jsdelivr.net/npm/${packageName.value}@${version.value}/${filePath.value}`,
      })
    }

    if (isBinaryFile.value || !fileContent.value) return commands

    commands.push(
      {
        id: 'code-copy-link',
        group: 'actions',
        label: $t('code.copy_link'),
        keywords: [packageName.value, filePath.value ?? ''],
        iconClass: 'i-lucide:link',
        action: () => {
          copyPermalinkUrl()
        },
      },
      {
        id: 'code-copy-file',
        group: 'actions',
        label: $t('command_palette.code.copy_file'),
        keywords: [packageName.value, filePath.value ?? '', $t('common.copy')],
        iconClass: 'i-lucide:file',
        action: () => {
          copyFileContent()
        },
      },
    )

    if (fileContent.value.markdownHtml) {
      commands.push(
        {
          id: 'code-markdown-preview',
          group: 'actions',
          label: $t('code.markdown_view_mode.preview'),
          keywords: [packageName.value, filePath.value ?? ''],
          iconClass: 'i-lucide:eye',
          active: markdownViewMode.value === 'preview',
          action: () => {
            markdownViewMode.value = 'preview'
          },
        },
        {
          id: 'code-markdown-source',
          group: 'actions',
          label: $t('code.markdown_view_mode.code'),
          keywords: [packageName.value, filePath.value ?? ''],
          iconClass: 'i-lucide:code',
          active: markdownViewMode.value === 'code',
          action: () => {
            markdownViewMode.value = 'code'
          },
        },
      )
    }

    return commands
  }),
)
</script>

<template>
  <main class="flex-1 flex flex-col">
    <PackageHeader
      :pkg="pkg"
      :resolved-version="version"
      :display-version="pkg?.requestedVersion"
      :latest-version="latestVersion"
      :version-url-pattern="versionUrlPattern"
      page="code"
    />

    <!-- Error: no version -->
    <div v-if="!version" class="container py-20 text-center">
      <p class="text-fg-muted mb-4">{{ $t('code.version_required') }}</p>
      <LinkBase variant="button-secondary" :to="packageRoute(packageName)">{{
        $t('code.go_to_package')
      }}</LinkBase>
    </div>

    <!-- Loading state -->
    <div
      v-else-if="treeStatus === 'pending'"
      class="container py-20 text-center md:min-h-[calc(100vh-10.5rem)]"
    >
      <div class="i-svg-spinners:ring-resize w-8 h-8 mx-auto text-fg-muted" />
      <p class="mt-4 text-fg-muted">{{ $t('code.loading_tree') }}</p>
    </div>

    <!-- Error state -->
    <div v-else-if="treeStatus === 'error'" class="container py-20 text-center" role="alert">
      <p class="text-fg-muted mb-4">{{ $t('code.failed_to_load_tree') }}</p>
      <LinkBase variant="button-secondary" :to="packageRoute(packageName, version)">{{
        $t('code.back_to_package')
      }}</LinkBase>
    </div>

    <!-- Main content: file tree + file viewer -->
    <div
      v-else-if="!!fileTree"
      id="code-page-container"
      class="w-full container grid grid-cols-[18rem_1fr] max-lg:grid-cols-[16rem_1fr] max-md:grid-cols-[1fr] border-border border-x px-0 mx-auto transition-[max-width] duration-300"
      :class="codeContainerFull ? 'container-full' : ''"
      dir="ltr"
    >
      <!-- File tree sidebar - sticky with internal scroll -->
      <aside
        class="sticky top-25 w-64 lg:w-72 hidden md:block h-[calc(100vh-10.5rem)] shrink-0 self-start bg-bg-subtle border-ie border-border"
      >
        <div class="h-[calc(100vh-10.5rem)] overflow-y-auto">
          <CodeFileTree
            :tree="fileTree.tree"
            :current-path="filePath ?? ''"
            :base-url="getCurrentCodeUrlWithPath()"
            :base-route="route"
            :loading-dirs="loadingDirs"
            @expand-dir="handleExpandDir"
          />
        </div>
      </aside>

      <!-- File content / Directory listing - sticky with internal scroll on desktop -->
      <div class="flex-1 grid grid-rows-[auto_1fr_auto] h-full min-h-full min-w-0 self-start">
        <CodeHeader
          :file-path="filePath"
          :loading="isLoading"
          :is-viewing-file="isViewingFile"
          :is-binary-file="isBinaryFile"
          :file-content="fileContent"
          v-model:markdown-view-mode="markdownViewMode"
          :selected-lines="selectedLines"
          :get-code-url-with-path="getCurrentCodeUrlWithPath"
          :package-name="packageName"
          :version="version"
          @mobile-tree-drawer-toggle="toggleMobileTreeDrawer()"
        />
        <!-- Loading file/directory content -->
        <CodeSkeletonLoader v-if="isLoading" />

        <!-- File viewer -->
        <template v-else-if="isViewingFile && !isBinaryFile && fileContent">
          <div
            v-if="fileContent.markdownHtml"
            v-show="markdownViewMode === 'preview'"
            class="flex min-h-full overflow-x-auto justify-center p-4"
          >
            <Readme :html="fileContent.markdownHtml.html" />
          </div>

          <CodeViewer
            v-show="!fileContent.markdownHtml || markdownViewMode === 'code'"
            :html="fileContent.html"
            :lines="fileContent.lines"
            :selected-lines="selectedLines"
            class="flex-1"
            @line-click="handleLineClick"
          />
          <!-- Bottom status bar -->
          <div class="sticky flex-auto bottom-0 bg-bg-subtle border-t border-border px-4 py-1">
            <div class="flex items-center h-5 font-mono gap-3 text-sm justify-end">
              <span class="text-fg-muted" dir="auto">{{
                $t('code.lines', { count: fileContent.lines })
              }}</span>
              <span v-if="currentNode?.size" class="text-fg-subtle">{{
                bytesFormatter.format(currentNode.size)
              }}</span>
            </div>
          </div>
        </template>

        <!-- Binary file warning -->
        <div v-else-if="isBinaryFile" class="py-20 text-center">
          <div class="i-lucide:binary w-12 h-12 mx-auto text-fg-subtle mb-4" />
          <p class="text-fg-muted mb-2">{{ $t('code.binary_file') }}</p>
          <p class="text-fg-subtle text-sm mb-4">
            {{
              $t('code.binary_rendering_warning', {
                contentType: fileContent?.contentType ?? 'unknown',
              })
            }}
          </p>
          <LinkBase
            variant="button-secondary"
            :to="`https://cdn.jsdelivr.net/npm/${packageName}@${version}/${filePath}`"
          >
            {{ $t('code.view_raw') }}
          </LinkBase>
        </div>

        <!-- File too large warning -->
        <div v-else-if="isFileTooLarge" class="py-20 text-center">
          <div class="i-lucide:file-text w-12 h-12 mx-auto text-fg-subtle mb-4" />
          <p class="text-fg-muted mb-2">{{ $t('code.file_too_large') }}</p>
          <p class="text-fg-subtle text-sm mb-4">
            {{
              $t('code.file_size_warning', { size: bytesFormatter.format(currentNode?.size ?? 0) })
            }}
          </p>
          <LinkBase
            variant="button-secondary"
            :to="`https://cdn.jsdelivr.net/npm/${packageName}@${version}/${filePath}`"
          >
            {{ $t('code.view_raw') }}
          </LinkBase>
        </div>

        <!-- Error loading file -->
        <div v-else-if="filePath && fileStatus === 'error'" class="py-20 text-center" role="alert">
          <div class="i-lucide:circle-alert w-8 h-8 mx-auto text-fg-subtle mb-4" />
          <p class="text-fg-muted mb-2">{{ $t('code.failed_to_load') }}</p>
          <p class="text-fg-subtle text-sm mb-4">{{ $t('code.unavailable_hint') }}</p>
          <LinkBase
            variant="button-secondary"
            :to="`https://cdn.jsdelivr.net/npm/${packageName}@${version}/${filePath}`"
          >
            {{ $t('code.view_raw') }}
          </LinkBase>
        </div>

        <!-- Error loading directory slice -->
        <div v-else-if="pathLoadError" class="py-20 text-center" role="alert">
          <div class="i-lucide:circle-alert w-8 h-8 mx-auto text-fg-subtle mb-4" />
          <p class="text-fg-muted mb-4">{{ $t('code.failed_to_load_tree') }}</p>
          <ButtonBase @click="retryPathLoad">{{ $t('common.retry') }}</ButtonBase>
        </div>

        <!-- Directory listing (when no file selected or viewing a directory) -->
        <template v-else>
          <CodeDirectoryListing
            :tree="fileTree.tree"
            :current-path="filePath ?? ''"
            :base-url="getCurrentCodeUrlWithPath()"
            :base-route="route"
          />
        </template>
      </div>
    </div>

    <!-- Mobile file tree toggle -->
    <ClientOnly>
      <Teleport to="body">
        <CodeMobileTreeDrawer
          v-if="fileTree"
          ref="mobileFileTreeRef"
          :tree="fileTree.tree"
          :current-path="filePath ?? ''"
          :base-url="getCurrentCodeUrlWithPath()"
          :base-route="route"
          :loading-dirs="loadingDirs"
          @expand-dir="handleExpandDir"
        />
      </Teleport>
    </ClientOnly>
  </main>
</template>

<style>
.container-full.container-full {
  @apply max-w-full border-0;
}
</style>
