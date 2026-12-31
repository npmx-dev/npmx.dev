import { describe, expect, it } from 'vite-plus/test'
import { parseLockfile } from '~/utils/tools/lockfile'
import { getPackage, listDirect } from './helpers'

describe('pnpm', () => {
  const v9 = `lockfileVersion: '9.0'

importers:

  .:
    dependencies:
      '@s/a':
        specifier: ^1.0.0
        version: 1.0.0(b@2.0.0)
      alias:
        specifier: npm:real@^3.0.0
        version: real@3.0.0
      jsr:
        specifier: jsr:@std/jsr@^1.0.0
        version: '@jsr/std__jsr@1.0.0'
      ws:
        specifier: workspace:*
        version: link:packages/ws
    devDependencies:
      b:
        specifier: 'catalog:'
        version: 2.0.0

  packages/ws:
    dependencies:
      tarball:
        specifier: user/tarball
        version: https://codeload.github.com/user/tarball/tar.gz/abc

packages:

  '@jsr/std__jsr@1.0.0':
    resolution: {integrity: sha512-a}

  '@s/a@1.0.0':
    resolution: {integrity: sha512-a}
    peerDependencies:
      b: '*'

  b@2.0.0:
    resolution: {integrity: sha512-a}

  real@3.0.0:
    resolution: {integrity: sha512-a}

  tarball@https://codeload.github.com/user/tarball/tar.gz/abc:
    resolution: {tarball: https://codeload.github.com/user/tarball/tar.gz/abc}
    version: 4.0.0

snapshots:

  '@jsr/std__jsr@1.0.0': {}

  '@s/a@1.0.0(b@2.0.0)':
    dependencies:
      b: 2.0.0
    optionalDependencies:
      alias: real@3.0.0

  b@2.0.0: {}

  real@3.0.0: {}

  tarball@https://codeload.github.com/user/tarball/tar.gz/abc: {}
`

  it('reads v9', () => {
    const lockfile = parseLockfile(v9)
    expect(listDirect(lockfile)).toEqual([
      'dependencies:@s/a@^1.0.0 -> @s/a@1.0.0(b@2.0.0)',
      'dependencies:alias@^3.0.0 -> real@3.0.0',
      'dependencies:jsr@jsr:@std/jsr@^1.0.0 -> @jsr/std__jsr@1.0.0',
      'dependencies:ws@workspace:* -> none',
      'devDependencies:b@catalog: -> b@2.0.0',
    ])
    expect(getPackage(lockfile, '@s/a@1.0.0(b@2.0.0)')).toEqual({
      id: '@s/a@1.0.0(b@2.0.0)',
      name: '@s/a',
      version: '1.0.0',
      nonRegistry: false,
      dependencies: ['real@3.0.0'],
      peerDependencies: ['b@2.0.0'],
    })
    expect(lockfile.packages.find(pkg => pkg.name === 'tarball')).toMatchObject({
      version: '4.0.0',
      nonRegistry: true,
    })
    expect(getPackage(lockfile, '@jsr/std__jsr@1.0.0')?.nonRegistry).toBe(true)
  })

  it('does not mistake dependencies named like object members for peers', () => {
    const lockfile = parseLockfile(`lockfileVersion: '9.0'

packages:

  a@1.0.0:
    resolution: {integrity: sha512-a}

  constructor@1.0.0:
    resolution: {integrity: sha512-a}

snapshots:

  a@1.0.0:
    dependencies:
      constructor: 1.0.0

  constructor@1.0.0: {}
`)
    expect(getPackage(lockfile, 'a@1.0.0')).toMatchObject({
      dependencies: ['constructor@1.0.0'],
      peerDependencies: [],
    })
  })

  it('skips the document that locks pnpm itself', () => {
    const env = `---\nlockfileVersion: '9.0'\n\nimporters:\n\n  .:\n    configDependencies: {}\n\n---\n`
    expect(parseLockfile(env + v9)).toEqual(parseLockfile(v9))
    expect(parseLockfile((env + v9).replaceAll('\n', '\r\n'))).toEqual(parseLockfile(v9))
  })

  it('reads v6 without workspaces', () => {
    const lockfile = parseLockfile(`lockfileVersion: '6.0'

dependencies:
  '@s/a':
    specifier: ^1.0.0
    version: 1.0.0(b@2.0.0)
  alias:
    specifier: npm:real@^3.0.0
    version: /real@3.0.0
  git:
    specifier: user/git
    version: github.com/user/git/abc

packages:

  /@s/a@1.0.0(b@2.0.0):
    resolution: {integrity: sha512-a}
    dependencies:
      b: 2.0.0

  /b@2.0.0:
    resolution: {integrity: sha512-a}

  /real@3.0.0:
    resolution: {integrity: sha512-a}

  github.com/user/git/abc:
    resolution: {tarball: https://codeload.github.com/user/git/tar.gz/abc}
    name: git
    version: 4.0.0
`)
    expect(listDirect(lockfile)).toEqual([
      'dependencies:@s/a@^1.0.0 -> /@s/a@1.0.0(b@2.0.0)',
      'dependencies:alias@^3.0.0 -> /real@3.0.0',
      'dependencies:git@user/git -> github.com/user/git/abc',
    ])
    expect(getPackage(lockfile, '/@s/a@1.0.0(b@2.0.0)')).toMatchObject({
      name: '@s/a',
      version: '1.0.0',
      dependencies: ['/b@2.0.0'],
    })
    expect(getPackage(lockfile, 'github.com/user/git/abc')).toMatchObject({
      name: 'git',
      version: '4.0.0',
      nonRegistry: true,
    })
  })

  it('reads v5', () => {
    const lockfile = parseLockfile(`lockfileVersion: 5.4

specifiers:
  '@s/a': ^1.0.0
  b: ^2.0.0

dependencies:
  '@s/a': 1.0.0_b@2.0.0

devDependencies:
  b: 2.0.0

packages:

  /@s/a/1.0.0_b@2.0.0:
    resolution: {integrity: sha512-a}
    dependencies:
      b: 2.0.0

  /b/2.0.0:
    resolution: {integrity: sha512-a}
`)
    expect(listDirect(lockfile)).toEqual([
      'dependencies:@s/a@^1.0.0 -> /@s/a/1.0.0_b@2.0.0',
      'devDependencies:b@^2.0.0 -> /b/2.0.0',
    ])
    expect(getPackage(lockfile, '/@s/a/1.0.0_b@2.0.0')).toMatchObject({
      name: '@s/a',
      version: '1.0.0',
      dependencies: ['/b/2.0.0'],
    })
  })
})
