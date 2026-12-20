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
import { findNodeAt, fitTree } from '~/utils/dependency-tree-canvas'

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

/** Build a tree from `[name, parent]` pairs; every package is at version 1.0.0. */
function tree(packages: Array<[string, string | null]>, vulnerable: string[] = []) {
  const counts = { total: 1, critical: 1, high: 0, moderate: 0, low: 0 }
  return {
    package: packages[0]![0],
    version: '1.0.0',
    packages: packages.map(([name, parent]) => ({
      name,
      version: '1.0.0',
      size: 10,
      parent: parent && `${parent}@1.0.0`,
    })),
    vulnerablePackages: vulnerable.map((name): PackageVulnerabilityInfo => ({
      name,
      version: '1.0.0',
      depth: 'transitive',
      path: [],
      counts,
      vulnerabilities: [
        { id: `GHSA-${name}`, summary: '', severity: 'critical', aliases: [], url: '' },
      ],
    })),
    deprecatedPackages: [],
    totalPackages: packages.length,
    failedQueries: 0,
    totalCounts: counts,
  } satisfies DependencyTreeResult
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
