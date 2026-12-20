import type { PackageFileTree, PackageFileTreeWireNode } from '#shared/types/npm-registry'

export interface MissingDirectoryFetch {
  mode: 'dir' | 'expand'
  dirPath: string
}

/**
 * Reconstruct `path` fields on compact wire nodes from their position in the tree.
 */
export function hydrateFileTree(
  nodes: PackageFileTreeWireNode[],
  parentPath: string = '',
): PackageFileTree[] {
  return nodes.map(node => {
    const path = node.path ?? (parentPath ? `${parentPath}/${node.name}` : node.name)
    if (node.type === 'directory') {
      return {
        name: node.name,
        path,
        type: 'directory',
        size: node.size,
        children: node.children ? hydrateFileTree(node.children, path) : undefined,
      }
    }
    return {
      name: node.name,
      path,
      type: 'file',
      size: node.size,
    }
  })
}

/**
 * Merge two file trees, preserving loaded `children` from either side.
 */
export function mergeFileTrees(
  existing: PackageFileTree[],
  incoming: PackageFileTree[],
): PackageFileTree[] {
  const existingByName = new Map(existing.map(node => [node.name, node]))

  return incoming.map(node => {
    const prev = existingByName.get(node.name)
    if (node.type === 'directory' && prev?.type === 'directory') {
      if (prev.children && node.children) {
        return {
          ...node,
          children: mergeFileTrees(prev.children, node.children),
        }
      }
      return {
        ...node,
        children: node.children ?? prev.children,
      }
    }
    return node
  })
}

/**
 * Attach loaded `children` to the directory at `dirPath`, returning a new tree array.
 */
export function attachDirectoryChildren(
  tree: PackageFileTree[],
  dirPath: string,
  children: PackageFileTree[],
): PackageFileTree[] {
  const parts = dirPath.split('/').filter(Boolean)
  if (parts.length === 0) {
    return mergeFileTrees(tree, children)
  }

  function update(nodes: PackageFileTree[], depth: number): PackageFileTree[] {
    const targetName = parts[depth]
    let changed = false

    const next = nodes.map(node => {
      if (node.name !== targetName || node.type !== 'directory') {
        return node
      }
      changed = true
      if (depth === parts.length - 1) {
        return {
          ...node,
          children: node.children ? mergeFileTrees(node.children, children) : children,
        }
      }
      if (!node.children) {
        return node
      }
      return {
        ...node,
        children: update(node.children, depth + 1),
      }
    })

    return changed ? next : nodes
  }

  return update(tree, 0)
}

/**
 * Look up a node by its raw route path, preserving trailing-slash semantics for directories.
 */
export function findTreeNode(
  tree: PackageFileTree[],
  filePathOrig: string | null | undefined,
): PackageFileTree | null {
  if (!filePathOrig) return null

  const parts = filePathOrig.split('/')
  let current: PackageFileTree[] | undefined = tree
  let lastFound: PackageFileTree | null = null
  const partsLength = parts.length

  for (let i = 0; i < partsLength; i++) {
    const part = parts[i]
    const isLast = i === partsLength - 1
    if (!part && isLast && lastFound?.type === 'directory') return lastFound
    const found: PackageFileTree | undefined = current?.find(n => n.name === part)
    if (!found) return null
    lastFound = found
    if (found.type === 'file' && isLast) return found
    current = found.children
  }

  return lastFound
}

/**
 * Determine the directory to pass to `?expand=` on initial load for a route path.
 * Returns `null` when the root listing already contains the entry.
 */
export function getInitialExpandDir(filePathOrig: string | null | undefined): string | null {
  if (!filePathOrig) return null

  if (filePathOrig.endsWith('/')) {
    const trimmed = filePathOrig.replace(/\/+$/, '')
    return trimmed || null
  }

  const lastSlash = filePathOrig.lastIndexOf('/')
  if (lastSlash <= 0) return null
  return filePathOrig.slice(0, lastSlash)
}

/**
 * Determine whether navigating to `filePathOrig` requires fetching unloaded directory data.
 */
export function resolveMissingDirectoryFetch(
  tree: PackageFileTree[],
  filePathOrig: string | null | undefined,
): MissingDirectoryFetch | null {
  if (!filePathOrig) return null

  const hasTrailingSlash = filePathOrig.endsWith('/')
  const normalized = filePathOrig.replace(/\/+$/, '')
  if (!normalized) return null

  const parts = normalized.split('/')
  let current: PackageFileTree[] | undefined = tree

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    const found: PackageFileTree | undefined = current?.find(n => n.name === part)
    if (!found || found.type === 'file') {
      return null
    }

    if (found.children === undefined) {
      if (i === parts.length - 1 || (i === parts.length - 2 && !hasTrailingSlash)) {
        return { mode: 'dir', dirPath: found.path }
      }
      const targetDir = hasTrailingSlash ? normalized : parts.slice(0, -1).join('/')
      return { mode: 'expand', dirPath: targetDir }
    }

    current = found.children
  }

  return null
}
