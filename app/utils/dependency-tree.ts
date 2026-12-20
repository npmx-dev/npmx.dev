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

function markVulnerablePath(node: DependencyTreeNode) {
  let current: DependencyTreeNode | null = node
  while (current && !current.hasVulnerablePath) {
    current.hasVulnerablePath = true
    current = current.parent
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
  const nodes = new Map<string, DependencyTreeNode>()

  // Dependents always come before their dependencies, so the parent node already exists
  for (const pkg of tree.packages) {
    const key = `${pkg.name}@${pkg.version}`
    const parent = pkg.parent === null ? root : nodes.get(pkg.parent)
    if (!parent) continue
    const isDirect = parent === root

    const node = createNode({
      id: isDirect ? dep.name : `${dep.name}>${key}`,
      name: pkg.name,
      version: pkg.version,
      range: isDirect ? dep.range : null,
      size: pkg.size,
      deprecated: deprecations.get(key) ?? null,
      vulnerabilities: vulnerabilities.get(key) ?? [],
      parent,
    })
    nodes.set(key, node)
    if (node.vulnerabilities.length > 0) markVulnerablePath(node)
  }

  for (const node of nodes.values()) {
    node.children.sort((a, b) => a.name.localeCompare(b.name))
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

  return layoutTree(copy(root, null))
}
