import { describe, expect, it } from 'vite-plus/test'
import {
  buildTaggedVersionRows,
  buildVersionToTagsMap,
  compareTagRows,
  compareVersionGroupKeys,
  filterVersions,
  getPrereleaseChannel,
  getPrereleaseChannelKey,
  getVersionGroupKey,
  getVersionGroupLabel,
  groupPrereleaseChannels,
  isSameVersionGroup,
  isUpcomingPrerelease,
  parseStableVersion,
} from '~/utils/versions'

describe('getPrereleaseChannel', () => {
  it('returns empty string for stable versions', () => {
    expect(getPrereleaseChannel('1.0.0')).toBe('')
  })

  it('extracts beta channel', () => {
    expect(getPrereleaseChannel('1.0.0-beta.1')).toBe('beta')
  })

  it('extracts alpha channel', () => {
    expect(getPrereleaseChannel('1.0.0-alpha.1')).toBe('alpha')
  })

  it('extracts rc channel', () => {
    expect(getPrereleaseChannel('4.0.0-rc.0')).toBe('rc')
  })

  it('extracts canary channel (Next.js style)', () => {
    expect(getPrereleaseChannel('15.3.0-canary.1')).toBe('canary')
  })

  it('handles versions with just channel name (TypeScript style)', () => {
    expect(getPrereleaseChannel('5.8.0-beta')).toBe('beta')
  })

  it('handles versions with numerical prerelease channel name', () => {
    expect(getPrereleaseChannel('3.0.0-0')).toBe('')
    expect(getPrereleaseChannel('3.0.0-1')).toBe('')
  })
})

describe('buildVersionToTagsMap', () => {
  it('builds map from simple dist-tags', () => {
    const distTags = {
      latest: '1.0.0',
      beta: '2.0.0-beta.1',
    }
    const map = buildVersionToTagsMap(distTags)
    expect(map.get('1.0.0')).toEqual(['latest'])
    expect(map.get('2.0.0-beta.1')).toEqual(['beta'])
  })

  it('groups multiple tags pointing to same version', () => {
    const distTags = {
      latest: '1.0.0',
      stable: '1.0.0',
      lts: '1.0.0',
    }
    const map = buildVersionToTagsMap(distTags)
    // Should be sorted with latest first, then alphabetically
    expect(map.get('1.0.0')).toEqual(['latest', 'lts', 'stable'])
  })

  it('handles Nuxt dist-tags', () => {
    // Real Nuxt dist-tags structure
    const distTags = {
      '1x': '1.4.5',
      '2x': '2.18.1',
      'alpha': '4.0.0-alpha.4',
      'rc': '4.0.0-rc.0',
      '3x': '3.21.0',
      'latest': '4.3.0',
    }
    const map = buildVersionToTagsMap(distTags)
    expect(map.get('4.3.0')).toEqual(['latest'])
    expect(map.get('3.21.0')).toEqual(['3x'])
    expect(map.size).toBe(6)
  })

  it('handles TypeScript dist-tags with overlapping versions', () => {
    // Simulating a scenario where latest and next point to same version
    const distTags = {
      latest: '5.8.3',
      next: '5.8.3',
      beta: '5.9.0-beta',
      rc: '5.9.0-rc',
    }
    const map = buildVersionToTagsMap(distTags)
    expect(map.get('5.8.3')).toEqual(['latest', 'next'])
    expect(map.get('5.9.0-beta')).toEqual(['beta'])
  })

  it('handles Next.js dist-tags', () => {
    // Real Next.js dist-tags structure
    const distTags = {
      'latest': '15.2.4',
      'canary': '15.3.0-canary.49',
      'rc': '15.2.0-rc.2',
      'experimental-react': '0.0.0-experimental-react',
    }
    const map = buildVersionToTagsMap(distTags)
    expect(map.get('15.2.4')).toEqual(['latest'])
    expect(map.get('15.3.0-canary.49')).toEqual(['canary'])
  })

  it('handles Vue dist-tags', () => {
    // Vue uses v3-latest, etc.
    const distTags = {
      'latest': '3.5.13',
      'next': '3.5.13',
      'v2-latest': '2.7.16',
      'csp': '1.0.28-csp',
    }
    const map = buildVersionToTagsMap(distTags)
    // latest and next both point to 3.5.13
    expect(map.get('3.5.13')).toEqual(['latest', 'next'])
    expect(map.get('2.7.16')).toEqual(['v2-latest'])
  })

  it('handles React dist-tags', () => {
    const distTags = {
      latest: '19.1.0',
      next: '19.1.0',
      canary: '19.1.0-canary-xyz',
      experimental: '0.0.0-experimental-xyz',
      rc: '19.0.0-rc.1',
    }
    const map = buildVersionToTagsMap(distTags)
    // latest and next both point to same version
    expect(map.get('19.1.0')).toEqual(['latest', 'next'])
  })
})

describe('buildTaggedVersionRows', () => {
  it('builds rows sorted by version descending', () => {
    const distTags = {
      latest: '2.0.0',
      beta: '3.0.0-beta.1',
      legacy: '1.0.0',
    }
    const rows = buildTaggedVersionRows(distTags)
    expect(rows.map(r => r.version)).toEqual(['3.0.0-beta.1', '2.0.0', '1.0.0'])
  })

  it('deduplicates versions with multiple tags', () => {
    const distTags = {
      latest: '1.0.0',
      stable: '1.0.0',
      beta: '2.0.0-beta.1',
    }
    const rows = buildTaggedVersionRows(distTags)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toEqual({
      id: 'version:2.0.0-beta.1',
      primaryTag: 'beta',
      tags: ['beta'],
      version: '2.0.0-beta.1',
    })
    expect(rows[1]).toEqual({
      id: 'version:1.0.0',
      primaryTag: 'latest',
      tags: ['latest', 'stable'],
      version: '1.0.0',
    })
  })

  it('uses latest as primary tag when present', () => {
    const distTags = {
      stable: '1.0.0',
      latest: '1.0.0',
      lts: '1.0.0',
    }
    const rows = buildTaggedVersionRows(distTags)
    expect(rows[0]!.primaryTag).toBe('latest')
    expect(rows[0]!.tags).toEqual(['latest', 'lts', 'stable'])
  })

  it('handles Vue scenario with latest and next on same version', () => {
    const distTags = {
      'latest': '3.5.13',
      'next': '3.5.13',
      'v2-latest': '2.7.16',
    }
    const rows = buildTaggedVersionRows(distTags)
    expect(rows).toHaveLength(2)
    // 3.5.13 should come first (higher version)
    expect(rows[0]).toEqual({
      id: 'version:3.5.13',
      primaryTag: 'latest',
      tags: ['latest', 'next'],
      version: '3.5.13',
    })
  })

  it('handles Nuxt scenario', () => {
    const distTags = {
      '1x': '1.4.5',
      '2x': '2.18.1',
      'alpha': '4.0.0-alpha.4',
      'rc': '4.0.0-rc.0',
      '3x': '3.21.0',
      'latest': '4.3.0',
    }
    const rows = buildTaggedVersionRows(distTags)
    expect(rows).toHaveLength(6)
    // Check order: 4.3.0 > 4.0.0-rc.0 > 4.0.0-alpha.4 > 3.21.0 > 2.18.1 > 1.4.5
    expect(rows.map(r => r.version)).toEqual([
      '4.3.0',
      '4.0.0-rc.0',
      '4.0.0-alpha.4',
      '3.21.0',
      '2.18.1',
      '1.4.5',
    ])
    expect(rows[0]!.tags).toEqual(['latest'])
  })
})

describe('getVersionGroupKey', () => {
  it('groups 1.x+ versions by major only', () => {
    expect(getVersionGroupKey('1.0.0')).toBe('1')
    expect(getVersionGroupKey('1.5.3')).toBe('1')
    expect(getVersionGroupKey('2.0.0')).toBe('2')
    expect(getVersionGroupKey('10.5.2')).toBe('10')
  })

  it('groups 0.x versions by major.minor', () => {
    expect(getVersionGroupKey('0.1.0')).toBe('0.1')
    expect(getVersionGroupKey('0.1.5')).toBe('0.1')
    expect(getVersionGroupKey('0.9.0')).toBe('0.9')
    expect(getVersionGroupKey('0.9.3')).toBe('0.9')
    expect(getVersionGroupKey('0.10.0')).toBe('0.10')
    expect(getVersionGroupKey('0.10.5')).toBe('0.10')
  })

  it('handles prerelease versions', () => {
    expect(getVersionGroupKey('1.0.0-beta.1')).toBe('1')
    expect(getVersionGroupKey('0.5.0-alpha.1')).toBe('0.5')
  })
})

describe('getVersionGroupLabel', () => {
  it('formats 1.x+ group keys', () => {
    expect(getVersionGroupLabel('1')).toBe('1.x')
    expect(getVersionGroupLabel('2')).toBe('2.x')
    expect(getVersionGroupLabel('10')).toBe('10.x')
  })

  it('formats 0.x group keys', () => {
    expect(getVersionGroupLabel('0.1')).toBe('0.1.x')
    expect(getVersionGroupLabel('0.9')).toBe('0.9.x')
    expect(getVersionGroupLabel('0.10')).toBe('0.10.x')
  })
})

describe('isSameVersionGroup', () => {
  it('groups 1.x+ versions by major', () => {
    expect(isSameVersionGroup('1.0.0', '1.5.3')).toBe(true)
    expect(isSameVersionGroup('1.0.0', '1.99.99')).toBe(true)
    expect(isSameVersionGroup('2.0.0', '2.1.0')).toBe(true)
  })

  it('separates different major versions', () => {
    expect(isSameVersionGroup('1.0.0', '2.0.0')).toBe(false)
    expect(isSameVersionGroup('1.5.3', '2.0.0')).toBe(false)
  })

  it('groups 0.x versions by major.minor', () => {
    expect(isSameVersionGroup('0.1.0', '0.1.5')).toBe(true)
    expect(isSameVersionGroup('0.9.0', '0.9.3')).toBe(true)
    expect(isSameVersionGroup('0.10.0', '0.10.5')).toBe(true)
  })

  it('separates different 0.x minor versions', () => {
    // This is the key test: 0.9.x should NOT be grouped with 0.10.x
    expect(isSameVersionGroup('0.9.0', '0.10.0')).toBe(false)
    expect(isSameVersionGroup('0.9.3', '0.10.5')).toBe(false)
    expect(isSameVersionGroup('0.1.0', '0.2.0')).toBe(false)
  })

  it('separates 0.x from 1.x', () => {
    expect(isSameVersionGroup('0.9.0', '1.0.0')).toBe(false)
    expect(isSameVersionGroup('0.99.99', '1.0.0')).toBe(false)
  })

  it('handles prerelease versions in 1.x+', () => {
    expect(isSameVersionGroup('1.0.0-beta.1', '1.0.0')).toBe(true)
    expect(isSameVersionGroup('1.0.0-alpha.1', '1.5.0')).toBe(true)
  })

  it('handles prerelease versions in 0.x', () => {
    expect(isSameVersionGroup('0.5.0-beta.1', '0.5.0')).toBe(true)
    expect(isSameVersionGroup('0.5.0-alpha.1', '0.5.3')).toBe(true)
    expect(isSameVersionGroup('0.5.0-beta.1', '0.6.0')).toBe(false)
  })
})

function row(version: string, tags: string[]) {
  return { id: `version:${version}`, primaryTag: tags[0]!, tags, version }
}

describe('compareTagRows', () => {
  it('sorts by tag priority ascending (rc before beta)', () => {
    const rc = row('2.0.0-rc.1', ['rc'])
    const beta = row('2.0.0-beta.1', ['beta'])
    expect(compareTagRows(rc, beta, {})).toBeLessThan(0)
    expect(compareTagRows(beta, rc, {})).toBeGreaterThan(0)
  })

  it('sorts by tag priority ascending (beta before alpha)', () => {
    const beta = row('2.0.0-beta.1', ['beta'])
    const alpha = row('2.0.0-alpha.1', ['alpha'])
    expect(compareTagRows(beta, alpha, {})).toBeLessThan(0)
  })

  it('falls back to publish date descending when priorities are equal', () => {
    const newer = row('1.1.0', ['legacy'])
    const older = row('1.0.0', ['legacy'])
    const times = { '1.1.0': '2024-06-01T00:00:00.000Z', '1.0.0': '2024-01-01T00:00:00.000Z' }
    expect(compareTagRows(newer, older, times)).toBeLessThan(0)
    expect(compareTagRows(older, newer, times)).toBeGreaterThan(0)
  })

  it('returns 0 for equal priority and equal publish time', () => {
    const a = row('1.0.0', ['legacy'])
    const b = row('1.0.1', ['legacy'])
    const times = { '1.0.0': '2024-01-01T00:00:00.000Z', '1.0.1': '2024-01-01T00:00:00.000Z' }
    expect(compareTagRows(a, b, times)).toBe(0)
  })

  it('uses minimum tag priority for multi-tag rows', () => {
    // Row with ['rc', 'next'] has min priority of rc (2)
    // Row with ['beta'] has priority 3 — so rc-row should sort first
    const rcAndNext = row('3.0.0-rc.1', ['rc', 'next'])
    const beta = row('3.0.0-beta.1', ['beta'])
    expect(compareTagRows(rcAndNext, beta, {})).toBeLessThan(0)
  })

  it('sorts unknown tags after known priority tags', () => {
    const known = row('2.0.0-alpha.1', ['alpha'])
    const unknown = row('2.0.0-custom.1', ['custom-tag'])
    expect(compareTagRows(known, unknown, {})).toBeLessThan(0)
  })

  it('sorts unknown tags by publish date descending', () => {
    const newer = row('2.0.0', ['v2-custom'])
    const older = row('1.0.0', ['v1-custom'])
    const times = { '2.0.0': '2025-01-01T00:00:00.000Z', '1.0.0': '2024-01-01T00:00:00.000Z' }
    expect(compareTagRows(newer, older, times)).toBeLessThan(0)
  })

  it('treats missing publish time as empty string (sorts last among same-priority rows)', () => {
    const withTime = row('1.1.0', ['legacy'])
    const withoutTime = row('1.0.0', ['legacy'])
    const times = { '1.1.0': '2024-06-01T00:00:00.000Z' }
    expect(compareTagRows(withTime, withoutTime, times)).toBeLessThan(0)
  })
})

describe('compareVersionGroupKeys', () => {
  it('sorts higher major before lower major', () => {
    expect(compareVersionGroupKeys('2', '1')).toBeLessThan(0)
    expect(compareVersionGroupKeys('1', '2')).toBeGreaterThan(0)
  })

  it('returns 0 for equal keys', () => {
    expect(compareVersionGroupKeys('3', '3')).toBe(0)
    expect(compareVersionGroupKeys('0.9', '0.9')).toBe(0)
  })

  it('sorts higher minor before lower minor for 0.x groups', () => {
    expect(compareVersionGroupKeys('0.10', '0.9')).toBeLessThan(0)
    expect(compareVersionGroupKeys('0.9', '0.10')).toBeGreaterThan(0)
  })

  it('sorts non-0.x keys (no minor) before 0.x keys with same major', () => {
    // major-only key "0" has no minor (undefined → -1), so "0.1" sorts before "0"
    expect(compareVersionGroupKeys('0.1', '0')).toBeLessThan(0)
  })

  it('sorts major-version groups in descending order when used with Array.sort', () => {
    const keys = ['1', '3', '2', '10']
    expect(keys.sort(compareVersionGroupKeys)).toEqual(['10', '3', '2', '1'])
  })

  it('sorts 0.x groups in descending minor order when used with Array.sort', () => {
    const keys = ['0.1', '0.10', '0.9', '0.2']
    expect(keys.sort(compareVersionGroupKeys)).toEqual(['0.10', '0.9', '0.2', '0.1'])
  })

  it('interleaves major and 0.x groups correctly', () => {
    const keys = ['0.9', '1', '0.10', '2']
    expect(keys.sort(compareVersionGroupKeys)).toEqual(['2', '1', '0.10', '0.9'])
  })
})

describe('filterVersions', () => {
  const versions = ['1.0.0', '1.1.0', '1.5.3', '2.0.0', '2.1.0', '3.0.0-beta.1']

  it('returns all versions for empty range', () => {
    expect(filterVersions(versions, '')).toEqual(new Set(versions))
  })

  it('returns all versions for whitespace-only range', () => {
    expect(filterVersions(versions, '   ')).toEqual(new Set(versions))
  })

  it('matches exact version', () => {
    expect(filterVersions(versions, '1.0.0')).toEqual(new Set(['1.0.0']))
  })

  it('matches caret range', () => {
    expect(filterVersions(versions, '^1.0.0')).toEqual(new Set(['1.0.0', '1.1.0', '1.5.3']))
  })

  it('matches tilde range', () => {
    expect(filterVersions(versions, '~1.0.0')).toEqual(new Set(['1.0.0']))
    expect(filterVersions(versions, '~1.1.0')).toEqual(new Set(['1.1.0']))
  })

  it('matches complex range', () => {
    // 3.0.0-beta.1 is included because with includePrerelease it is < 3.0.0
    expect(filterVersions(versions, '>=2.0.0 <3.0.0')).toEqual(
      new Set(['2.0.0', '2.1.0', '3.0.0-beta.1']),
    )
  })

  it('matches prerelease versions with includePrerelease', () => {
    expect(filterVersions(versions, '>=3.0.0-beta.0')).toEqual(new Set(['3.0.0-beta.1']))
  })

  it('returns empty set for invalid range', () => {
    expect(filterVersions(versions, 'not-a-range!!!')).toEqual(new Set())
  })

  it('returns empty set for empty versions array', () => {
    expect(filterVersions([], '^1.0.0')).toEqual(new Set())
  })
})

describe('parseStableVersion', () => {
  it('parses a standard stable semver version', () => {
    expect(parseStableVersion('1.2.3')).toEqual({
      major: 1,
      minor: 2,
      patch: 3,
    })
  })

  it('parses a stable semver version prefixed with v', () => {
    expect(parseStableVersion('v1.2.3')).toEqual({
      major: 1,
      minor: 2,
      patch: 3,
    })
  })

  it('parses a stable semver version with build metadata', () => {
    expect(parseStableVersion('1.2.3+build.1')).toEqual({
      major: 1,
      minor: 2,
      patch: 3,
    })
  })

  it('parses a v-prefixed stable semver version with build metadata', () => {
    expect(parseStableVersion('v1.2.3+build.1')).toEqual({
      major: 1,
      minor: 2,
      patch: 3,
    })
  })

  it('parses zero values', () => {
    expect(parseStableVersion('0.0.0')).toEqual({
      major: 0,
      minor: 0,
      patch: 0,
    })
  })

  it('parses large numeric values', () => {
    expect(parseStableVersion('123.456.789')).toEqual({
      major: 123,
      minor: 456,
      patch: 789,
    })
  })

  it('parses versions with whitespace', () => {
    expect(parseStableVersion(' 1.2.3 ')).toEqual({
      major: 1,
      minor: 2,
      patch: 3,
    })
  })

  it('returns null for prerelease versions', () => {
    expect(parseStableVersion('1.2.3-beta.1')).toBeNull()
  })

  it('returns null for alpha versions', () => {
    expect(parseStableVersion('1.2.3-alpha')).toBeNull()
  })

  it('returns null for release candidate versions', () => {
    expect(parseStableVersion('1.2.3-rc.1')).toBeNull()
  })

  it('returns null for versions missing the patch number', () => {
    expect(parseStableVersion('1.2')).toBeNull()
  })

  it('returns null for versions missing the minor and patch numbers', () => {
    expect(parseStableVersion('1')).toBeNull()
  })

  it('returns null for versions with extra numeric segments', () => {
    expect(parseStableVersion('1.2.3.4')).toBeNull()
  })

  it('returns null for non-numeric versions', () => {
    expect(parseStableVersion('latest')).toBeNull()
  })

  it('returns null for empty strings', () => {
    expect(parseStableVersion('')).toBeNull()
  })

  it('returns null for uppercase V prefixes', () => {
    expect(parseStableVersion('V1.2.3')).toBeNull()
  })

  it('returns null for versions with invalid build metadata characters', () => {
    expect(parseStableVersion('1.2.3+build/1')).toBeNull()
  })
})

describe('getPrereleaseChannelKey', () => {
  it('combines the version group and the channel', () => {
    expect(getPrereleaseChannelKey('8.0.0-beta.3')).toBe('8:beta')
    expect(getPrereleaseChannelKey('0.9.0-rc.1')).toBe('0.9:rc')
  })

  it('puts every 0.0.0 snapshot build in one channel', () => {
    expect(getPrereleaseChannelKey('0.0.0-experimental-ad68f00c-20261219')).toBe('0.0.0')
    expect(getPrereleaseChannelKey('0.0.0-wasm-20220921185024')).toBe('0.0.0')
  })

  it('returns null for stable and invalid versions', () => {
    expect(getPrereleaseChannelKey('8.0.0')).toBeNull()
    expect(getPrereleaseChannelKey('nope')).toBeNull()
  })
})

describe('groupPrereleaseChannels', () => {
  it('groups prereleases by channel, newest channel first', () => {
    const channels = groupPrereleaseChannels(
      [
        { version: '8.0.0', time: '2024-03-01T00:00:00.000Z' },
        { version: '8.0.0-beta.1', time: '2024-01-01T00:00:00.000Z' },
        { version: '8.0.0-beta.2', time: '2024-02-01T00:00:00.000Z' },
        { version: '9.0.0-alpha.0', time: '2024-04-01T00:00:00.000Z' },
        { version: '0.0.0-insiders.abc', time: '2024-05-01T00:00:00.000Z' },
        { version: '0.0.0-vt-root-anim-20230801', time: '2023-08-01T00:00:00.000Z' },
      ],
      {},
    )

    expect(channels).toEqual([
      { head: '9.0.0-alpha.0', key: '9:alpha', label: '9.x alpha', versions: ['9.0.0-alpha.0'] },
      {
        head: '8.0.0-beta.2',
        key: '8:beta',
        label: '8.x beta',
        versions: ['8.0.0-beta.2', '8.0.0-beta.1'],
      },
      {
        head: '0.0.0-insiders.abc',
        key: '0.0.0',
        label: '0.0.0',
        versions: ['0.0.0-insiders.abc', '0.0.0-vt-root-anim-20230801'],
      },
    ])
  })

  it('orders builds by publish date and uses the tagged one as head', () => {
    const [channel] = groupPrereleaseChannels(
      [
        { version: '19.3.0-canary-ff8f88fc-20260915', time: '2026-09-15T00:00:00.000Z' },
        { version: '19.3.0-canary-ad68f00c-20261219', time: '2026-12-19T00:00:00.000Z' },
        { version: '19.3.0-canary-0b1c2d3e-20261220', time: '2026-12-20T00:00:00.000Z' },
      ],
      { canary: '19.3.0-canary-ad68f00c-20261219' },
    )

    expect(channel?.head).toBe('19.3.0-canary-ad68f00c-20261219')
    expect(channel?.versions).toEqual([
      '19.3.0-canary-0b1c2d3e-20261220',
      '19.3.0-canary-ad68f00c-20261219',
      '19.3.0-canary-ff8f88fc-20260915',
    ])
  })
})

describe('isUpcomingPrerelease', () => {
  const time = {
    '8.4.4': '2026-12-10T00:00:00.000Z',
    '8.5.0-beta.0': '2026-12-01T00:00:00.000Z',
    '6.0.0-alpha.24': '2024-09-01T00:00:00.000Z',
    '8.4.0-canary.1': '2026-12-15T00:00:00.000Z',
  }

  it('is true for prereleases newer than the anchor', () => {
    expect(isUpcomingPrerelease('8.5.0-beta.0', '8.4.4', time)).toBe(true)
  })

  it('is true for prereleases published after the anchor', () => {
    expect(isUpcomingPrerelease('8.4.0-canary.1', '8.4.4', time)).toBe(true)
  })

  it('is false for stale prereleases', () => {
    expect(isUpcomingPrerelease('6.0.0-alpha.24', '8.4.4', time)).toBe(false)
  })

  it('is true without an anchor', () => {
    expect(isUpcomingPrerelease('1.0.0-beta.0', null, {})).toBe(true)
  })
})
