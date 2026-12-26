import type {
  DependencyTreeResult,
  PackageVulnerabilityInfo,
} from '#shared/types/dependency-analysis'
import type { PackageJsonDependency } from '~/utils/parse-package-json-deps'
import { describe, expect, it } from 'vite-plus/test'
import {
  TREE_COLUMN_WIDTH,
  TREE_ROW_HEIGHT,
  buildDependencyTree,
  pickVulnerableBranches,
} from '~/utils/dependency-tree'
import { findNodeAt, fitTree, getLabel } from '~/utils/dependency-tree-canvas'

function dependency(
  name: string,
  overrides: Partial<PackageJsonDependency> = {},
): PackageJsonDependency {
  return {
    name,
    packageName: name,
    range: '^1.0.0',
    category: 'dependencies',
    nonRegistry: false,
    ...overrides,
  }
}

/** Build a tree from `[name, parent]` edges; every package is at version 1.0.0. */
function tree(
  edges: Array<[string, string | null]>,
  vulnerable: string[] = [],
): DependencyTreeResult {
  const packages = [...new Set(edges.map(([name]) => name))]
  const counts = { total: 1, critical: 1, high: 0, moderate: 0, low: 0 }
  return {
    package: packages[0]!,
    version: '1.0.0',
    packages: packages.map(name => ({
      name,
      version: '1.0.0',
      size: 10,
      dependencies: edges.filter(([, parent]) => parent === name).map(([dep]) => `${dep}@1.0.0`),
    })),
    vulnerablePackages: vulnerable.map((name): PackageVulnerabilityInfo => ({
      name,
      version: '1.0.0',
      depth: 'transitive',
      path: [],
      counts,
      vulnerabilities: [
        {
          id: `GHSA-${name}`,
          summary: '',
          severity: 'critical',
          aliases: [],
          url: '',
          sources: ['osv'],
        },
      ],
    })),
    deprecatedPackages: [],
    totalPackages: packages.length,
    failedQueries: 0,
    sourceStatus: { osv: 'ok' },
    totalCounts: counts,
  }
}

const requestTree = tree(
  [
    ['request', null],
    ['har-validator', 'request'],
    ['form-data', 'request'],
    ['ajv', 'har-validator'],
    ['har-schema', 'har-validator'],
  ],
  ['ajv'],
)

describe('buildDependencyTree', () => {
  it('gives each leaf a row and centers dependents on their dependencies', () => {
    const nodes = buildDependencyTree(
      'app',
      [dependency('request')],
      new Map([['request', requestTree]]),
    )

    expect(
      nodes.map(({ name, x, y }) => [name, x / TREE_COLUMN_WIDTH, y / TREE_ROW_HEIGHT]),
    ).toEqual([
      ['app', 0, 0.75],
      ['request', 1, 0.75],
      ['form-data', 2, 0],
      ['har-validator', 2, 1.5],
      ['ajv', 3, 1],
      ['har-schema', 3, 2],
    ])
  })

  it('marks every package from the root down to the vulnerable one', () => {
    const nodes = buildDependencyTree(
      'app',
      [dependency('request'), dependency('safe')],
      new Map([
        ['request', requestTree],
        ['safe', tree([['safe', null]])],
      ]),
    )

    expect(nodes.filter(node => node.hasVulnerablePath).map(node => node.name)).toEqual([
      'app',
      'request',
      'har-validator',
      'ajv',
    ])
  })

  it('shows dependencies without a tree as pending, failed or non-registry', () => {
    const nodes = buildDependencyTree(
      'app',
      [dependency('a'), dependency('b'), dependency('c', { nonRegistry: true })],
      new Map([['b', null]]),
    )

    expect(nodes.slice(1).map(node => node.status)).toEqual(['pending', 'failed', 'non-registry'])
  })

  it('keeps ids unique when dependencies share packages, and stable once loaded', () => {
    const deps = [dependency('a'), dependency('b')]
    const pending = buildDependencyTree('app', deps, new Map())
    const loaded = buildDependencyTree(
      'app',
      deps,
      new Map([
        [
          'a',
          tree([
            ['a', null],
            ['shared', 'a'],
          ]),
        ],
        [
          'b',
          tree([
            ['b', null],
            ['shared', 'b'],
          ]),
        ],
      ]),
    )

    const ids = loaded.map(node => node.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(expect.arrayContaining(pending.map(node => node.id)))
  })
})

describe('packages with several dependents', () => {
  // root → a → shared → vulnerable, root → b → c → shared, and shared → a closes a cycle
  const nodes = buildDependencyTree(
    'app',
    [dependency('root')],
    new Map([
      [
        'root',
        tree(
          [
            ['root', null],
            ['a', 'root'],
            ['b', 'root'],
            ['safe', 'root'],
            ['shared', 'a'],
            ['c', 'b'],
            ['shared', 'c'],
            ['a', 'shared'],
            ['vulnerable', 'shared'],
          ],
          ['vulnerable'],
        ),
      ],
    ]),
  )
  const dependentsOf = (all: typeof nodes, name: string) =>
    all.filter(node => node.name === name).map(node => node.parent?.name)

  it('repeats a package under each dependent, but expands it once', () => {
    expect(dependentsOf(nodes, 'shared').sort()).toEqual(['a', 'c'])
    expect(dependentsOf(nodes, 'a').sort()).toEqual(['root', 'shared'])
    expect(dependentsOf(nodes, 'vulnerable')).toEqual(['shared'])
    expect(new Set(nodes.map(node => node.id)).size).toBe(nodes.length)
  })

  it('links repeats to the expanded package', () => {
    const repeat = nodes.find(node => node.name === 'shared' && node.parent?.name === 'c')!
    const expanded = nodes.find(node => node.id === repeat.expandedId)!

    expect(repeat.children).toEqual([])
    expect(expanded.parent?.name).toBe('a')
    expect(expanded.children.map(node => node.name)).toEqual(['a', 'vulnerable'])
    expect(expanded.expandedId).toBeNull()
  })

  it('does not link repeats of a package without dependencies', () => {
    const leaves = buildDependencyTree(
      'app',
      [dependency('root')],
      new Map([
        [
          'root',
          tree([
            ['root', null],
            ['a', 'root'],
            ['leaf', 'root'],
            ['leaf', 'a'],
          ]),
        ],
      ]),
    ).filter(node => node.name === 'leaf')

    expect(leaves.map(node => node.expandedId)).toEqual([null, null])
  })

  it('marks and keeps every path to a vulnerable package', () => {
    expect(nodes.filter(node => !node.hasVulnerablePath).map(node => node.name)).toEqual(['safe'])

    const picked = pickVulnerableBranches(nodes[0]!)
    expect(picked).toHaveLength(nodes.length - 1)
    const expandedIds = picked.flatMap(node => node.expandedId ?? [])
    expect(expandedIds).toHaveLength(2)
    expect(picked.map(node => node.id)).toEqual(expect.arrayContaining(expandedIds))
  })

  it('does not link repeats to a package whose dependencies are all left out', () => {
    const picked = pickVulnerableBranches(
      buildDependencyTree(
        'app',
        [dependency('root')],
        new Map([
          [
            'root',
            tree(
              [
                ['root', null],
                ['a', 'root'],
                ['shared', 'root'],
                ['shared', 'a'],
                ['safe', 'shared'],
              ],
              ['shared'],
            ),
          ],
        ]),
      )[0]!,
    )

    const shared = picked.filter(node => node.name === 'shared')
    expect(shared.map(node => node.expandedId)).toEqual([null, null])
  })

  it('reserves space for the icon only on linked repeats', () => {
    const repeat = nodes.find(node => node.expandedId !== null)!
    const label = getLabel(repeat)
    expect(label.iconX).toBeGreaterThan(label.x + label.width)
    const iconSize = 12
    expect(label.iconX! + iconSize).toBeLessThan(label.end)
    expect(getLabel({ ...repeat, expandedId: null }).iconX).toBeNull()
  })

  it('keeps labels of repeats within the tree column', () => {
    const repeat = nodes.find(node => node.expandedId !== null)!
    const long = { ...repeat, name: 'n'.repeat(50), version: '1'.repeat(50) }
    expect(getLabel(long).end - long.x).toBeLessThan(TREE_COLUMN_WIDTH)
  })
})

describe('pickVulnerableBranches', () => {
  it('keeps only vulnerable paths, laid out without gaps, and leaves the tree untouched', () => {
    const nodes = buildDependencyTree(
      'app',
      [dependency('safe'), dependency('request'), dependency('pending')],
      new Map([
        ['safe', tree([['safe', null]])],
        ['request', requestTree],
      ]),
    )
    const before = nodes.map(({ id, y, children }) => [id, y, children.length])

    const picked = pickVulnerableBranches(nodes[0]!)

    expect(picked.map(({ name, depth, y }) => [name, depth, y])).toEqual([
      ['app', 0, 0],
      ['request', 1, 0],
      ['har-validator', 2, 0],
      ['ajv', 3, 0],
    ])
    expect(picked[3]!.parent).toBe(picked[2])
    expect(nodes.map(({ id, y, children }) => [id, y, children.length])).toEqual(before)
  })
})

describe('findNodeAt', () => {
  const nodes = buildDependencyTree('app', [dependency('a'), dependency('b')], new Map())
  const viewport = { x: 100, y: 50, scale: 1 }

  it('matches dots and labels in screen coordinates', () => {
    const x = TREE_COLUMN_WIDTH + viewport.x
    expect(findNodeAt(nodes, { x, y: 50 }, viewport)?.name).toBe('a')
    expect(findNodeAt(nodes, { x: x + 15, y: 50 + TREE_ROW_HEIGHT }, viewport)?.name).toBe('b')
  })

  it('ignores empty space and the root', () => {
    expect(findNodeAt(nodes, { x: 5, y: 5 }, viewport)).toBeNull()
    expect(findNodeAt(nodes, { x: 100, y: 50 + TREE_ROW_HEIGHT / 2 }, viewport)).toBeNull()
  })
})

describe('fitTree', () => {
  it('centers on the root when the tree is too large to stay legible', () => {
    const deps = Array.from({ length: 500 }, (_, i) => dependency(`pkg-${i}`))
    const nodes = buildDependencyTree('app', deps, new Map())
    const { y, scale } = fitTree(nodes, { width: 1000, height: 600 })

    expect(nodes[0]!.y * scale + y).toBeCloseTo(300)
  })
})
