import type { PackageHealth } from '#shared/types/dependency-analysis'
import type { LockfilePackage } from '~/utils/tools/lockfile'
import { describe, expect, it } from 'vite-plus/test'
import { buildDependencyTree } from '~/utils/dependency-tree'
import { buildLockedTrees, getInstalledPackages } from '~/utils/tools/locked-tree'
import { parsePackageJsonDependencies } from '~/utils/tools/package-json'

function locked(id: string, version: string, dependencies: string[] = [], nonRegistry = false) {
  const pkg: LockfilePackage = {
    id,
    name: id.split('/').at(-1)!,
    version,
    dependencies,
    peerDependencies: [],
    nonRegistry,
  }
  return [id, pkg] as const
}

describe('buildLockedTrees', () => {
  it('builds the installed tree, telling copies of the same version apart', () => {
    const packages = new Map([
      locked('a', '1.0.0', ['a/shared', 'git']),
      locked('b', '1.0.0', ['shared']),
      locked('shared', '1.0.0', ['old']),
      locked('a/shared', '1.0.0', ['new']),
      locked('old', '1.0.0', ['b']),
      locked('new', '2.0.0'),
      locked('git', '1.0.0', [], true),
    ])
    const old: PackageHealth = {
      name: 'old',
      version: '1.0.0',
      size: 7,
      deprecated: 'gone',
      vulnerabilities: [
        { id: 'GHSA-a', summary: '', severity: 'high', aliases: [], url: '', sources: ['osv'] },
      ],
    }
    const { dependencies } = parsePackageJsonDependencies({
      dependencies: { a: '^1.0.0', b: '^1.0.0', unlocked: '*' },
    })
    for (const dep of dependencies) dep.packageId = packages.has(dep.name) ? dep.name : undefined

    const trees = buildLockedTrees(dependencies, packages, new Map([['old@1.0.0', old]]))
    expect([...trees.keys()]).toEqual(['a', 'b'])

    const nodes = buildDependencyTree('app', dependencies, trees)
    expect(nodes.map(node => `${'  '.repeat(node.depth)}${node.name}@${node.version}`)).toEqual([
      'app@null',
      '  a@1.0.0',
      '    git@1.0.0',
      '    shared@1.0.0',
      '      new@2.0.0',
      '  b@1.0.0',
      '    shared@1.0.0',
      '      old@1.0.0',
      '        b@1.0.0',
      '  unlocked@null',
    ])
    expect(nodes.find(node => node.name === 'git')?.status).toBe('non-registry')
    expect(nodes.find(node => node.name === 'old')).toMatchObject({ size: 7, deprecated: 'gone' })
    expect(nodes.find(node => node.name === 'a')?.hasVulnerablePath).toBe(false)
    expect(nodes.find(node => node.name === 'b')?.hasVulnerablePath).toBe(true)
  })
})

describe('getInstalledPackages', () => {
  it('links peer dependencies only when nothing else installs them', () => {
    const packages = [
      { ...locked('plugin', '1.0.0')[1], peerDependencies: ['copy/host', 'missing-peer'] },
      { ...locked('other', '1.0.0')[1], peerDependencies: ['missing-peer'] },
      locked('host', '1.0.0')[1],
      locked('copy/host', '1.0.0')[1],
      locked('missing-peer', '1.0.0', ['nested'])[1],
      { ...locked('nested', '1.0.0')[1], peerDependencies: ['deep-peer'] },
      locked('deep-peer', '1.0.0')[1],
      locked('unrelated', '1.0.0')[1],
    ]
    const { dependencies } = parsePackageJsonDependencies({
      dependencies: { plugin: '*', other: '*', host: '*' },
    })
    for (const dep of dependencies) dep.packageId = dep.name

    const installed = getInstalledPackages(dependencies, packages)
    expect(
      Object.fromEntries(Array.from(installed, ([id, pkg]) => [id, pkg.dependencies])),
    ).toEqual({
      'plugin': [],
      'other': ['missing-peer'],
      'host': [],
      'missing-peer': ['nested'],
      'nested': ['deep-peer'],
      'deep-peer': [],
    })
  })
})
