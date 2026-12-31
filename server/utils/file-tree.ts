import type { ExtendedPackageJson, TypesPackageInfo } from '#shared/utils/package-analysis'
import { Buffer } from 'node:buffer'
import { getLatestVersion } from 'fast-npm-meta'
import { createError } from 'nuxt/server'
import { $fetch } from 'ofetch'
import { flattenFileTree } from '#server/utils/import-resolver'

export const FILE_TREE_CACHE_MAX_BYTES = 8 * 1024 * 1024
export const FILE_TREE_CACHE_MAX_ENTRIES = 32
export const FILE_TREE_CACHE_TTL_MS = 5 * 60 * 1000
const FILE_TREE_FETCH_TIMEOUT_MS = 15_000

interface CachedFileTreeEntry {
  data: JsDelivrPackageResponse
  bytes: number
  expiresAt: number
}

const fileTreeCache = new Map<string, CachedFileTreeEntry>()
const inFlightFileTreeFetches = new Map<string, Promise<JsDelivrPackageResponse>>()
let fileTreeCacheBytes = 0

function pruneExpiredCacheEntries(now: number): void {
  for (const [key, entry] of fileTreeCache) {
    if (entry.expiresAt <= now) {
      fileTreeCache.delete(key)
      fileTreeCacheBytes -= entry.bytes
    }
  }
}

function getCachedFileTree(key: string): JsDelivrPackageResponse | undefined {
  const entry = fileTreeCache.get(key)
  if (!entry) return undefined

  if (entry.expiresAt <= Date.now()) {
    fileTreeCache.delete(key)
    fileTreeCacheBytes -= entry.bytes
    return undefined
  }

  fileTreeCache.delete(key)
  fileTreeCache.set(key, entry)
  return entry.data
}

function setCachedFileTree(key: string, data: JsDelivrPackageResponse, bytes: number): void {
  if (bytes > FILE_TREE_CACHE_MAX_BYTES) return

  const now = Date.now()
  pruneExpiredCacheEntries(now)

  const existing = fileTreeCache.get(key)
  if (existing) {
    fileTreeCache.delete(key)
    fileTreeCacheBytes -= existing.bytes
  }

  while (
    (fileTreeCacheBytes + bytes > FILE_TREE_CACHE_MAX_BYTES ||
      fileTreeCache.size >= FILE_TREE_CACHE_MAX_ENTRIES) &&
    fileTreeCache.size > 0
  ) {
    const oldestKey = fileTreeCache.keys().next().value
    if (oldestKey === undefined) break
    const oldest = fileTreeCache.get(oldestKey)
    fileTreeCache.delete(oldestKey)
    if (oldest) {
      fileTreeCacheBytes -= oldest.bytes
    }
  }

  fileTreeCache.set(key, {
    data,
    bytes,
    expiresAt: now + FILE_TREE_CACHE_TTL_MS,
  })
  fileTreeCacheBytes += bytes
}

export function clearFileTreeCache(): void {
  fileTreeCache.clear()
  inFlightFileTreeFetches.clear()
  fileTreeCacheBytes = 0
}

function createAbortError(): Error {
  const error = new Error('The operation was aborted')
  error.name = 'AbortError'
  return error
}

function raceWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) {
    return Promise.reject(createAbortError())
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(createAbortError())
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      value => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      error => {
        signal.removeEventListener('abort', onAbort)
        reject(error)
      },
    )
  })
}

async function fetchFileTreeUncached(
  packageName: string,
  version: string,
): Promise<{ data: JsDelivrPackageResponse; bytes: number }> {
  const url = `https://data.jsdelivr.com/v1/packages/npm/${packageName}@${version}`
  const response = await fetch(url, { signal: AbortSignal.timeout(FILE_TREE_FETCH_TIMEOUT_MS) })

  if (!response.ok) {
    if (response.status === 404) {
      throw createError({ statusCode: 404, message: 'Package or version not found' })
    }
    throw createError({ statusCode: 502, message: 'Failed to fetch file list from jsDelivr' })
  }

  if (typeof response.text === 'function') {
    const text = await response.text()
    return {
      data: JSON.parse(text) as JsDelivrPackageResponse,
      bytes: Buffer.byteLength(text, 'utf8'),
    }
  }

  const data = (await response.json()) as JsDelivrPackageResponse
  return {
    data,
    bytes: Buffer.byteLength(JSON.stringify(data), 'utf8'),
  }
}

/**
 * Fetch the file tree from jsDelivr API, sharing a byte- and TTL-bounded in-memory LRU cache
 * across slices and callers while preserving per-call `AbortSignal` cancellation.
 */
export function fetchFileTree(
  packageName: string,
  version: string,
  signal?: AbortSignal,
): Promise<JsDelivrPackageResponse> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError())
  }

  const key = `${packageName}@${version}`
  const cached = getCachedFileTree(key)
  if (cached) {
    return Promise.resolve(cached)
  }

  let pending = inFlightFileTreeFetches.get(key)
  if (!pending) {
    pending = fetchFileTreeUncached(packageName, version)
      .then(({ data, bytes }) => {
        setCachedFileTree(key, data, bytes)
        return data
      })
      .finally(() => {
        inFlightFileTreeFetches.delete(key)
      })
    inFlightFileTreeFetches.set(key, pending)
  }

  return raceWithSignal(pending, signal)
}

/**
 * Convert jsDelivr nested structure to our PackageFileTree format
 */
export function convertToFileTree(
  nodes: JsDelivrFileNode[],
  parentPath: string = '',
): PackageFileTree[] {
  const result: PackageFileTree[] = []

  for (const node of nodes) {
    const path = parentPath ? `${parentPath}/${node.name}` : node.name

    if (node.type === 'directory') {
      const children = node.files ? convertToFileTree(node.files, path) : []

      result.push({
        name: node.name,
        path,
        type: 'directory',
        size: children.reduce((total, child) => total + (child.size ?? 0), 0),
        children,
      })
    } else {
      result.push({
        name: node.name,
        path,
        type: 'file',
        hash: node.hash,
        size: node.size,
      })
    }
  }

  // Sort: directories first, then files, alphabetically within each group
  result.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === 'directory' ? -1 : 1
    }
    return a.name.localeCompare(b.name)
  })

  return result
}

/**
 * Maximum total nodes in a tree or subtree to inline completely in a single `/api/registry/files` response.
 */
const INLINE_TREE_NODE_LIMIT = 100

function compareTreeNodes(
  a: { type: 'file' | 'directory'; name: string },
  b: { type: 'file' | 'directory'; name: string },
): number {
  if (a.type !== b.type) {
    return a.type === 'directory' ? -1 : 1
  }
  return a.name.localeCompare(b.name)
}

function computeSubtreeSize(nodes: JsDelivrFileNode[]): number {
  let total = 0
  for (const node of nodes) {
    if (node.type === 'directory') {
      if (node.files) {
        total += computeSubtreeSize(node.files)
      }
    } else {
      total += node.size ?? 0
    }
  }
  return total
}

function countNodesUpTo(nodes: JsDelivrFileNode[], limit: number, current: number = 0): number {
  let count = current
  for (const node of nodes) {
    count++
    if (count > limit) {
      return count
    }
    if (node.type === 'directory' && node.files) {
      count = countNodesUpTo(node.files, limit, count)
      if (count > limit) {
        return count
      }
    }
  }
  return count
}

function findJsDelivrDirectory(
  nodes: JsDelivrFileNode[],
  dirPath: string,
): JsDelivrFileNode | null {
  let current: JsDelivrFileNode[] | undefined = nodes
  let found: JsDelivrFileNode | undefined

  for (const part of dirPath.split('/')) {
    found = current?.find(node => node.name === part && node.type === 'directory')
    if (!found) {
      return null
    }
    current = found.files
  }

  return found ?? null
}

function serializeWireNodes(
  nodes: JsDelivrFileNode[],
  recursive: boolean,
): PackageFileTreeWireNode[] {
  const result: PackageFileTreeWireNode[] = []

  for (const node of nodes) {
    if (node.type === 'directory') {
      const childNodes = node.files ?? []
      if (recursive || childNodes.length === 0) {
        const children = serializeWireNodes(childNodes, recursive)
        result.push({
          name: node.name,
          type: 'directory',
          size: children.reduce((total, child) => total + (child.size ?? 0), 0),
          children,
        })
      } else {
        result.push({
          name: node.name,
          type: 'directory',
          size: computeSubtreeSize(childNodes),
        })
      }
    } else {
      result.push({
        name: node.name,
        type: 'file',
        size: node.size,
      })
    }
  }

  result.sort(compareTreeNodes)
  return result
}

function serializeExpandedChain(
  nodes: JsDelivrFileNode[],
  chainParts: string[],
  depth: number,
  inlineLimit: number,
): PackageFileTreeWireNode[] {
  const result: PackageFileTreeWireNode[] = []

  for (const node of nodes) {
    if (node.type === 'directory') {
      const childNodes = node.files ?? []
      if (depth < chainParts.length && node.name === chainParts[depth]) {
        const children =
          depth === chainParts.length - 1
            ? serializeWireNodes(childNodes, countNodesUpTo(childNodes, inlineLimit) <= inlineLimit)
            : serializeExpandedChain(childNodes, chainParts, depth + 1, inlineLimit)
        result.push({
          name: node.name,
          type: 'directory',
          size: children.reduce((total, child) => total + (child.size ?? 0), 0),
          children,
        })
      } else if (childNodes.length === 0) {
        result.push({
          name: node.name,
          type: 'directory',
          size: 0,
          children: [],
        })
      } else {
        result.push({
          name: node.name,
          type: 'directory',
          size: computeSubtreeSize(childNodes),
        })
      }
    } else {
      result.push({
        name: node.name,
        type: 'file',
        size: node.size,
      })
    }
  }

  result.sort(compareTreeNodes)
  return result
}

/**
 * Build a compact wire slice of a jsDelivr file tree, omitting `hash` and `path`.
 * Returns `null` when the requested `dir` or `expand` directory does not exist.
 */
export function buildFileTreeSlice(
  nodes: JsDelivrFileNode[],
  options: {
    dir?: string
    expand?: string
    inlineLimit?: number
  } = {},
): PackageFileTreeWireNode[] | null {
  const inlineLimit = options.inlineLimit ?? INLINE_TREE_NODE_LIMIT

  if (options.dir) {
    const target = findJsDelivrDirectory(nodes, options.dir)
    if (!target) {
      return null
    }
    const childNodes = target.files ?? []
    return serializeWireNodes(childNodes, countNodesUpTo(childNodes, inlineLimit) <= inlineLimit)
  }

  if (options.expand) {
    const target = findJsDelivrDirectory(nodes, options.expand)
    if (!target) {
      return null
    }
    if (countNodesUpTo(nodes, inlineLimit) <= inlineLimit) {
      return serializeWireNodes(nodes, true)
    }
    return serializeExpandedChain(nodes, options.expand.split('/'), 0, inlineLimit)
  }

  return serializeWireNodes(nodes, countNodesUpTo(nodes, inlineLimit) <= inlineLimit)
}

/**
 * Fetch and convert file tree for a package version.
 * Returns the full response including tree and metadata.
 */
export async function getPackageFileTree(
  packageName: string,
  version: string,
  signal?: AbortSignal,
): Promise<PackageFileTreeResponse> {
  const jsDelivrData = await fetchFileTree(packageName, version, signal)
  const tree = convertToFileTree(jsDelivrData.files)

  return {
    package: packageName,
    version,
    default: jsDelivrData.default ?? undefined,
    tree,
  }
}

/**
 * Fetch @types package info including deprecation status using fast-npm-meta.
 * Returns undefined if the package doesn't exist.
 */
async function fetchTypesPackageInfo(packageName: string): Promise<TypesPackageInfo | undefined> {
  const result = await getLatestVersion(packageName, { metadata: true, throw: false })
  if ('error' in result) {
    return undefined
  }
  return {
    packageName,
    deprecated: result.deprecated,
  }
}

interface AnalysisPackageJson extends ExtendedPackageJson {
  readme?: string
}

export async function fetchPackageWithTypesAndFiles(
  packageName: string,
  version?: string,
): Promise<{
  pkg: AnalysisPackageJson
  typesPackage?: TypesPackageInfo
  files?: Set<string>
}> {
  // Fetch main package data
  const encodedName = encodePackageName(packageName)
  const versionSuffix = version ? `/${version}` : '/latest'

  const pkg = await $fetch<AnalysisPackageJson>(`${NPM_REGISTRY}/${encodedName}${versionSuffix}`)

  let typesPackage: TypesPackageInfo | undefined
  let files: Set<string> | undefined

  // Only attempt to fetch @types + file tree when the package doesn't ship its own types
  if (!hasBuiltInTypes(pkg)) {
    const typesPkgName = getTypesPackageName(packageName)
    const resolvedVersion = pkg.version ?? version ?? 'latest'

    // Fetch both in parallel — they're independent
    const [typesResult, fileTreeResult] = await Promise.allSettled([
      fetchTypesPackageInfo(typesPkgName),
      getPackageFileTree(packageName, resolvedVersion),
    ])

    if (typesResult.status === 'fulfilled') {
      typesPackage = typesResult.value
    }

    if (fileTreeResult.status === 'fulfilled') {
      files = flattenFileTree(fileTreeResult.value.tree)
    }
  }

  return { pkg, typesPackage, files }
}
