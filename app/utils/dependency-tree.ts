import type { DependencyTreeResult, VulnerabilitySummary } from '#shared/types/dependency-analysis'
import type { PackageJsonDependency } from '~/utils/parse-package-json-deps'

/** Layout distances, in unscaled canvas pixels */
export const TREE_COLUMN_WIDTH = 340
export const TREE_ROW_HEIGHT = 24

export interface DependencyTreeNode {
  id: string
  name: string
  version: string | null
  range: string | null
  size: number
  status: 'resolved' | 'pending' | 'failed' | 'non-registry'
  deprecated: string | null
  vulnerabilities: VulnerabilitySummary[]
  hasVulnerablePath: boolean
  /** For a repeated package, the id of the node that shows its dependencies (null if it has none) */
  expandedId: string | null
  parent: DependencyTreeNode | null
  children: DependencyTreeNode[]
  depth: number
  x: number
  y: number
}

function createNode(
  fields: Pick<DependencyTreeNode, 'id' | 'name'> & Partial<DependencyTreeNode>,
): DependencyTreeNode {
  const { parent = null } = fields
  const depth = parent ? parent.depth + 1 : 0
  const node: DependencyTreeNode = {
    version: null,
    range: null,
    size: 0,
    status: 'resolved',
    deprecated: null,
    vulnerabilities: [],
    hasVulnerablePath: false,
    expandedId: null,
    children: [],
    ...fields,
    parent,
    depth,
    x: depth * TREE_COLUMN_WIDTH,
    y: 0,
  }
  parent?.children.push(node)
  return node
}

/**
 * Mark a package, its repeats and everything that leads to any of them.
 * Marked nodes are skipped, so dependency cycles end.
 */
function markVulnerablePaths(
  node: DependencyTreeNode,
  repeats: ReadonlyMap<DependencyTreeNode, DependencyTreeNode[]>,
) {
  const queue = [node]
  for (const current of queue) {
    if (current.hasVulnerablePath) continue
    current.hasVulnerablePath = true
    if (current.parent) queue.push(current.parent)
    queue.push(...(repeats.get(current) ?? []))
  }
}

function addResolvedTree(
  root: DependencyTreeNode,
  dep: PackageJsonDependency,
  tree: DependencyTreeResult,
) {
  const vulnerabilities = new Map(
    tree.vulnerablePackages.map(pkg => [`${pkg.name}@${pkg.version}`, pkg.vulnerabilities]),
  )
  const deprecations = new Map(
    tree.deprecatedPackages.map(pkg => [`${pkg.name}@${pkg.version}`, pkg.message]),
  )
  const packages = new Map(tree.packages.map(pkg => [`${pkg.name}@${pkg.version}`, pkg]))
  const expanded = new Map<string, DependencyTreeNode>()
  const repeats = new Map<DependencyTreeNode, DependencyTreeNode[]>()

  // Every dependent gets its own node for a package, but only the one closest to the root (hence
  // breadth-first) is expanded: repeating whole subtrees can take millions of nodes.
  const queue = [...packages.keys()].slice(0, 1).map(key => ({ key, parent: root }))
  for (const { key, parent } of queue) {
    const pkg = packages.get(key)
    const original = expanded.get(key)
    if (!pkg || original === parent) continue
    const isDirect = parent === root

    const node = createNode({
      id: isDirect ? dep.name : `${original ? parent.id : dep.name}>${key}`,
      name: pkg.name,
      version: pkg.version,
      range: isDirect ? dep.range : null,
      size: pkg.size,
      deprecated: deprecations.get(key) ?? null,
      vulnerabilities: vulnerabilities.get(key) ?? [],
      parent,
    })

    if (original) {
      const siblings = repeats.get(original)
      if (siblings) siblings.push(node)
      else repeats.set(original, [node])
      continue
    }
    expanded.set(key, node)
    for (const dependency of pkg.dependencies) queue.push({ key: dependency, parent: node })
  }

  for (const node of expanded.values()) {
    if (node.vulnerabilities.length > 0) markVulnerablePaths(node, repeats)
    node.children.sort((a, b) => a.name.localeCompare(b.name))
    if (node.children.length === 0) continue
    for (const repeat of repeats.get(node) ?? []) repeat.expandedId = node.id
  }
}

/**
 * Give every leaf its own row and center dependents on their dependencies.
 * Returns the nodes depth-first, so nodes of equal depth are ordered top to bottom.
 */
function layoutTree(root: DependencyTreeNode): DependencyTreeNode[] {
  const nodes: DependencyTreeNode[] = []
  let nextRow = 0

  function place(node: DependencyTreeNode) {
    nodes.push(node)
    node.children.forEach(place)

    const first = node.children[0]
    const last = node.children.at(-1)
    node.y = first && last ? (first.y + last.y) / 2 : nextRow++ * TREE_ROW_HEIGHT
  }

  place(root)
  return nodes
}

/**
 * Build the positioned tree of a package.json. The first node is the root.
 * Dependencies missing from `trees` are still pending; a `null` tree could not be analyzed.
 */
export function buildDependencyTree(
  rootName: string,
  dependencies: PackageJsonDependency[],
  trees: ReadonlyMap<string, DependencyTreeResult | null>,
): DependencyTreeNode[] {
  const root = createNode({ id: '', name: rootName })

  for (const dep of dependencies) {
    const tree = trees.get(dep.name)
    if (tree) {
      addResolvedTree(root, dep, tree)
      continue
    }

    createNode({
      id: dep.name,
      name: dep.nonRegistry ? dep.name : dep.packageName,
      range: dep.range,
      status: dep.nonRegistry ? 'non-registry' : tree === null ? 'failed' : 'pending',
      parent: root,
    })
  }

  return layoutTree(root)
}

/** Copy a tree without the branches that have no vulnerable packages, closing the gaps they leave */
export function pickVulnerableBranches(root: DependencyTreeNode): DependencyTreeNode[] {
  function copy(node: DependencyTreeNode, parent: DependencyTreeNode | null): DependencyTreeNode {
    const result = createNode({ ...node, parent, children: [] })
    for (const child of node.children) {
      if (child.hasVulnerablePath) copy(child, result)
    }
    return result
  }

  const nodes = layoutTree(copy(root, null))
  // Repeats have nothing to link to once all dependencies of the expanded node are left out
  const expandedIds = new Set(nodes.filter(node => node.children.length > 0).map(node => node.id))
  for (const node of nodes) {
    if (node.expandedId !== null && !expandedIds.has(node.expandedId)) node.expandedId = null
  }
  return nodes
}
