import { describe, expect, it } from 'vite-plus/test'
import { parseLockfile } from '~/utils/tools/lockfile'
import { getPackage, listDirect } from './helpers'

describe('npm', () => {
  const v3 = parseLockfile(
    JSON.stringify({
      lockfileVersion: 3,
      packages: {
        '': {
          name: 'demo',
          workspaces: ['packages/*'],
          dependencies: { '@s/a': '^1.0.0', 'alias': 'npm:real@^3.0.0', 'ws': '*' },
          devDependencies: { b: '^2.0.0', tarball: 'https://example.com/tarball.tgz' },
        },
        'packages/ws': { name: 'ws', version: '1.0.0', dependencies: { b: '^1.0.0' } },
        'packages/ws/node_modules/b': { version: '1.0.0' },
        'node_modules/ws': { resolved: 'packages/ws', link: true },
        'node_modules/@s/a': {
          version: '1.0.1',
          dependencies: { b: '^1.0.0', git: 'user/git' },
          peerDependencies: { c: '*', alias: '*', missing: '*' },
          peerDependenciesMeta: { alias: { optional: true } },
        },
        'node_modules/@s/a/node_modules/b': { version: '1.0.0', dependencies: { c: '*' } },
        'node_modules/alias': { name: 'real', version: '3.0.0' },
        'node_modules/b': { version: '2.0.0' },
        'node_modules/c': { version: '1.0.0' },
        'node_modules/git': { version: '1.0.0', resolved: 'git+ssh://git@github.com/user/git' },
        'node_modules/tarball': {
          version: '1.0.0',
          resolved: 'https://example.com/tarball.tgz',
        },
      },
    }),
  )

  it('resolves dependencies from the closest node_modules', () => {
    expect(v3).toMatchObject({ name: 'demo' })
    expect(getPackage(v3, 'node_modules/@s/a')).toEqual({
      id: 'node_modules/@s/a',
      name: '@s/a',
      version: '1.0.1',
      nonRegistry: false,
      dependencies: ['node_modules/@s/a/node_modules/b', 'node_modules/git'],
      peerDependencies: ['node_modules/c'],
    })
    expect(getPackage(v3, 'node_modules/@s/a/node_modules/b')?.dependencies).toEqual([
      'node_modules/c',
    ])
  })

  it('lists the dependencies of the root', () => {
    expect(listDirect(v3)).toEqual([
      'dependencies:@s/a@^1.0.0 -> node_modules/@s/a',
      'dependencies:alias@^3.0.0 -> node_modules/alias',
      'dependencies:ws@* -> none',
      'devDependencies:b@^2.0.0 -> node_modules/b',
      'devDependencies:tarball@https://example.com/tarball.tgz -> node_modules/tarball',
    ])
    expect(v3.packages.map(pkg => pkg.id)).not.toContain('node_modules/ws')
  })

  it('reads aliases and non-registry packages', () => {
    expect(getPackage(v3, 'node_modules/alias')?.name).toBe('real')
    expect(v3.packages.filter(pkg => pkg.nonRegistry).map(pkg => pkg.name)).toEqual([
      'git',
      'tarball',
    ])
  })
})
