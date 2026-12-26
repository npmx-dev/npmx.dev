import { describe, expect, it } from 'vite-plus/test'
import {
  getDefaultDependencySection,
  getPackageDependencyData,
  hasPackageDependencies,
  inferDependencyRegistry,
  normalizeDependencies,
} from '~/utils/npm/package-dependency-sections'

function getSections(version: Parameters<typeof getPackageDependencyData>[0]) {
  return getPackageDependencyData(version).sections
}

describe('package-dependency-sections', () => {
  it('normalizes dependency records stripping protocol aliases', () => {
    const raw = {
      'vue': '^3.0.0',
      'typescript7': 'npm:typescript@^7.0.2',
      'std-path': 'jsr:@std/path@^1.0.0',
      '@deno/doc': 'jsr:^0.189.1',
    }
    expect(normalizeDependencies(raw)).toEqual({
      'vue': { name: 'vue', version: '^3.0.0' },
      'typescript7': { name: 'typescript', version: '^7.0.2' },
      'std-path': { name: '@std/path', version: '^1.0.0' },
      '@deno/doc': { name: '@deno/doc', version: 'jsr:^0.189.1' },
    })
  })

  it('detects jsr registry from package name', () => {
    expect(inferDependencyRegistry('@jsr/std__path', '^1.0.0')).toBe('jsr')
    expect(inferDependencyRegistry('lodash', '^4.0.0')).toBe('npm')
  })

  it('builds sections in order and omits empty ones', () => {
    const sections = getSections({
      dependencies: { lodash: '^4.0.0' },
      devDependencies: { vitest: '^1.0.0' },
      peerDependencies: { vue: '^3.0.0' },
      peerDependenciesMeta: { vue: { optional: true } },
    })

    expect(sections.map(s => s.id)).toEqual(['dependencies', 'devDependencies', 'peerDependencies'])
    expect(sections[1]?.items[0]?.flags).toEqual(['dev'])
    expect(sections[2]?.items[0]?.flags).toEqual(['peer', 'optional'])
  })

  it('correctly handles alias dependencies', () => {
    const sections = getSections({
      dependencies: {
        typescript: 'npm:typescript@^7.0.2',
        typescript5: 'npm:typescript@~5.7.3',
        typescript6: 'npm:typescript@^6.0.3',
      },
    })

    expect(sections[0]?.items).toEqual([
      {
        name: 'typescript',
        packageName: 'typescript',
        range: '^7.0.2',
        registry: 'npm',
        flags: [],
      },
      {
        name: 'typescript5',
        packageName: 'typescript',
        range: '~5.7.3',
        registry: 'npm',
        flags: [],
      },
      {
        name: 'typescript6',
        packageName: 'typescript',
        range: '^6.0.3',
        registry: 'npm',
        flags: [],
      },
    ])
  })

  it('includes optionalDependencies section when present', () => {
    const sections = getSections({
      dependencies: { lodash: '^4.0.0' },
      optionalDependencies: { fsevents: '^2.3.0' },
    })

    expect(sections.map(s => s.id)).toEqual(['dependencies', 'optionalDependencies'])
    expect(sections[1]?.items[0]).toEqual({
      name: 'fsevents',
      packageName: 'fsevents',
      range: '^2.3.0',
      registry: 'npm',
      flags: ['optional'],
    })
  })

  it('reports whether a version has dependencies', () => {
    expect(hasPackageDependencies({})).toBe(false)
    expect(
      hasPackageDependencies({
        optionalDependencies: { fsevents: '^2.0.0' },
      }),
    ).toBe(true)
  })

  it('defaults to the first available section', () => {
    const sections = getSections({
      devDependencies: { vitest: '^1.0.0' },
    })
    expect(getDefaultDependencySection(sections)).toBe('devDependencies')
  })

  it('unique items when merging several sections and combines flags', () => {
    const items = getPackageDependencyData(
      {
        devDependencies: { '@astrojs/markdown-remark': '^7.3.0' },
        peerDependencies: { '@astrojs/markdown-remark': '^7.3.0' },
        peerDependenciesMeta: { '@astrojs/markdown-remark': { optional: true } },
        optionalDependencies: { sharp: '^0.35.4' },
      },
      ['devDependencies', 'peerDependencies', 'optionalDependencies'],
    ).allItems
    expect(items.map(item => item.name)).toEqual(['@astrojs/markdown-remark', 'sharp'])
    expect(items[0]?.flags).toEqual(['dev', 'peer', 'optional'])
    expect(items[1]?.flags).toEqual(['optional'])
  })
})
