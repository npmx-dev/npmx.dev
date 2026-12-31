import { describe, expect, it } from 'vite-plus/test'
import { parseProjectFile } from '~/utils/tools/project-file'

const packageJson = JSON.stringify({ name: 'demo', dependencies: { a: '^1.0.0' } })
const npmLock = JSON.stringify({
  name: 'demo',
  lockfileVersion: 3,
  packages: {
    '': { name: 'demo', dependencies: { a: '^1.0.0', ws: '*', missing: '*' } },
    'node_modules/a': { version: '1.2.0' },
    'node_modules/ws': { resolved: 'packages/ws', link: true },
    'packages/ws': { name: 'ws', dependencies: { b: '*' } },
  },
})

describe('parseProjectFile', () => {
  it('reads a package.json without installed versions', () => {
    const { name, dependencies } = parseProjectFile(packageJson)
    expect(name).toBe('demo')
    expect(dependencies.map(dep => [dep.name, dep.version])).toEqual([['a', undefined]])
  })

  it('reads the installed versions of the root from a lockfile', () => {
    const { name, dependencies } = parseProjectFile(npmLock)
    expect(name).toBe('demo')
    expect(dependencies.map(dep => [dep.name, dep.version, dep.nonRegistry])).toEqual([
      ['a', '1.2.0', false],
      ['ws', undefined, true],
      ['missing', undefined, false],
    ])
  })

  it('marks linked pnpm workspaces as local whatever their range', () => {
    const text = `lockfileVersion: '9.0'\nimporters:\n  .:\n    dependencies:\n      ws:\n        specifier: latest\n        version: link:packages/ws\n`
    expect(parseProjectFile(text).dependencies[0]).toMatchObject({
      name: 'ws',
      nonRegistry: true,
    })
  })

  it('rejects other files', () => {
    expect(() => parseProjectFile('text')).toThrow(/Invalid package\.json/)
    expect(() => parseProjectFile('#!/usr/bin/env bun\nbun-lockfile-format-v0')).toThrow(
      /bun\.lockb/,
    )
  })
})
