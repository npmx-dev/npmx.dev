import type { VulnerabilitySummary } from '#shared/types/dependency-analysis'
import type { PackageJsonDependency } from '~/utils/tools/package-json'

export const TREE_COLUMN_WIDTH = 340
export const TREE_ROW_HEIGHT = 24

interface ResolvedPackage {
  id?: string
  name: string
  version: string | null
  size: number
  nonRegistry?: boolean
  dependencies: string[]
}

export interface ResolvedTree {
  /** Starts with the direct dependency itself */
  packages: ResolvedPackage[]
  vulnerablePackages: { name: string; version: string; vulnerabilities: VulnerabilitySummary[] }[]
  deprecatedPackages: { name: string; version: string; message: string }[]
}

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

function markVulnerablePaths(
  node: DependencyTreeNode,
  repeats: ReadonlyMap<DependencyTreeNode, DependencyTreeNode[]>,
) {
  const queue = [node]
  for (const current of queue) {
    if (current.hasVulnerablePath) continue
    current.hasVulnerablePath = true
    if (current.parent) queue.push(current.parent)
    queue.push(...(repeats.get(current) || []))
  }
}

function addResolvedTree(root: DependencyTreeNode, dep: PackageJsonDependency, tree: ResolvedTree) {
  const vulnerabilities = new Map(
    tree.vulnerablePackages.map(pkg => [`${pkg.name}@${pkg.version}`, pkg.vulnerabilities]),
  )
  const deprecations = new Map(
    tree.deprecatedPackages.map(pkg => [`${pkg.name}@${pkg.version}`, pkg.message]),
  )
  const packages = new Map(tree.packages.map(pkg => [pkg.id || `${pkg.name}@${pkg.version}`, pkg]))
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
    const release = `${pkg.name}@${pkg.version}`

    const node = createNode({
      id: isDirect ? dep.name : `${original ? parent.id : dep.name}>${key}`,
      name: pkg.name,
      version: pkg.version,
      range: isDirect ? dep.range : null,
      size: pkg.size,
      status: pkg.nonRegistry ? 'non-registry' : 'resolved',
      deprecated: deprecations.get(release) || null,
      vulnerabilities: vulnerabilities.get(release) || [],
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
    for (const repeat of repeats.get(node) || []) repeat.expandedId = node.id
  }
}

/** Returns the nodes depth-first, so nodes of equal depth are ordered top to bottom */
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

export function buildDependencyTree(
  rootName: string,
  dependencies: PackageJsonDependency[],
  trees: ReadonlyMap<string, ResolvedTree | null>,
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

export function pickVulnerableBranches(root: DependencyTreeNode): DependencyTreeNode[] {
  function copy(node: DependencyTreeNode, parent: DependencyTreeNode | null): DependencyTreeNode {
    const result = createNode({ ...node, parent, children: [] })
    for (const child of node.children) {
      if (child.hasVulnerablePath) copy(child, result)
    }
    return result
  }

  const nodes = layoutTree(copy(root, null))
  const expandedIds = new Set(nodes.filter(node => node.children.length > 0).map(node => node.id))
  for (const node of nodes) {
    if (node.expandedId !== null && !expandedIds.has(node.expandedId)) node.expandedId = null
  }
  return nodes
}
