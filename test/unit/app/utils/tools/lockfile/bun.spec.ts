import { describe, expect, it } from 'vite-plus/test'
import { parseLockfile } from '~/utils/tools/lockfile'
import { getPackage, listDirect } from './helpers'

describe('bun', () => {
  const lockfile = parseLockfile(`{
  "lockfileVersion": 1,
  "workspaces": {
    "": {
      "name": "demo",
      "dependencies": { "@s/a": "^1.0.0", "alias": "npm:real@^3.0.0", "ws": "workspace:*", },
      "devDependencies": { "b": "^2.0.0", "constructor": "^9.0.0", },
    },
    "packages/ws": { "name": "ws", "dependencies": { "b": "^1.0.0", "git": "user/git", }, },
  },
  "packages": {
    "@s/a": ["@s/a@1.0.0", "", { "dependencies": { "b": "^1.0.0" }, "peerDependencies": { "alias": "*", "git": "*" }, "optionalPeers": ["git"] }, "sha512-a"],
    "alias": ["real@3.0.0", "", {}, "sha512-a"],
    "b": ["b@2.0.0", "", {}, "sha512-a"],
    "git": ["git@github:user/git#abc", {}, "user-git-abc"],
    "s": ["s@1.0.0", "", {}, "sha512-a"],
    "ws": ["ws@workspace:packages/ws"],
    "@s/a/b": ["b@1.0.0", "", { "dependencies": { "s": "*" } }, "sha512-a"],
    "ws/b": ["b@1.0.0", "", {}, "sha512-a"],
  }
}`)

  it('resolves nested packages', () => {
    expect(lockfile).toMatchObject({ name: 'demo' })
    expect(getPackage(lockfile, '@s/a')?.dependencies).toEqual(['@s/a/b'])
    expect(getPackage(lockfile, '@s/a')?.peerDependencies).toEqual(['alias'])
    expect(getPackage(lockfile, '@s/a/b')?.dependencies).toEqual(['s'])
    expect(lockfile.packages.filter(pkg => pkg.nonRegistry).map(pkg => pkg.name)).toEqual(['git'])
  })

  it('lists the dependencies of the root', () => {
    expect(listDirect(lockfile)).toEqual([
      'dependencies:@s/a@^1.0.0 -> @s/a',
      'dependencies:alias@^3.0.0 -> alias',
      'dependencies:ws@workspace:* -> none',
      'devDependencies:b@^2.0.0 -> b',
      'devDependencies:constructor@^9.0.0 -> none',
    ])
  })
})
