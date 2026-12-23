import type { ReleaseLineEntry } from '#shared/utils/release-lines'
import { describe, expect, it } from 'vite-plus/test'
import {
  getAnchorVersion,
  getPrereleaseChannel,
  getPrereleaseChannelKey,
  getReleaseLineKey,
  getReleaseLineLabel,
  groupReleaseLines,
  summarizeReleaseLines,
} from '#shared/utils/release-lines'

const NOW = Date.parse('2026-12-01T00:00:00.000Z')
const RECENT = '2026-10-01T00:00:00.000Z'
const OLD = '2020-01-01T00:00:00.000Z'

function entries(versions: string[], options: { deprecated?: string[]; recent?: string[] } = {}) {
  return versions.map<ReleaseLineEntry>(version => ({
    version,
    time: options.recent?.includes(version) ? RECENT : OLD,
    deprecated: options.deprecated?.includes(version) ? 'Deprecated' : undefined,
  }))
}

function summarize(result: ReturnType<typeof groupReleaseLines>) {
  return {
    visible: result.lines.slice(0, result.visibleCount).map(line => line.head),
    older: result.lines.slice(result.visibleCount).map(line => line.key),
  }
}

describe('getReleaseLineKey', () => {
  it('uses the major from 1.0.0 on', () => {
    expect(getReleaseLineKey('7.5.2', false)).toBe('7')
    expect(getReleaseLineKey('1.0.0', true)).toBe('1')
  })

  it('splits 0.x minors only when asked to', () => {
    expect(getReleaseLineKey('0.9.3', true)).toBe('0.9')
    expect(getReleaseLineKey('0.9.3', false)).toBe('0')
  })

  it('returns null for prereleases and invalid versions', () => {
    expect(getReleaseLineKey('8.0.0-beta.1', false)).toBeNull()
    expect(getReleaseLineKey('not-a-version', false)).toBeNull()
  })
})

describe('getReleaseLineLabel', () => {
  it('appends .x to the key', () => {
    expect(getReleaseLineLabel('7')).toBe('7.x')
    expect(getReleaseLineLabel('0.9')).toBe('0.9.x')
    expect(getReleaseLineLabel('0')).toBe('0.x')
  })
})

describe('getAnchorVersion', () => {
  it('uses latest when it is stable', () => {
    expect(getAnchorVersion(entries(['2.0.0', '1.0.0']), { latest: '1.0.0' })).toBe('1.0.0')
  })

  it('falls back to the newest stable version that is not deprecated', () => {
    expect(
      getAnchorVersion(
        entries(['27.0.0-alpha.0', '26.1.0', '26.2.0', '27.0.0'], { deprecated: ['27.0.0'] }),
        {
          latest: '27.0.0-alpha.0',
        },
      ),
    ).toBe('26.2.0')
  })

  it('returns null without stable versions', () => {
    expect(getAnchorVersion(entries(['1.0.0-beta.1']), { latest: '1.0.0-beta.1' })).toBeNull()
  })
})

describe('groupReleaseLines', () => {
  it('groups stable versions by major, newest first', () => {
    const result = groupReleaseLines(
      entries(['1.0.0', '2.1.0', '2.0.0', '2.2.0-beta.1', '1.5.3']),
      { latest: '2.1.0' },
      NOW,
    )

    expect(result.lines).toEqual([
      { head: '2.1.0', isDeprecated: false, key: '2', versions: ['2.1.0', '2.0.0'] },
      { head: '1.5.3', isDeprecated: false, key: '1', versions: ['1.5.3', '1.0.0'] },
    ])
    expect(result.prereleaseChannelCount).toBe(1)
  })

  it('groups by minor while the package is on 0.x', () => {
    const result = groupReleaseLines(
      entries(['0.10.1', '0.10.0', '0.9.3', '0.1.0']),
      { latest: '0.10.1' },
      NOW,
    )

    expect(result.splitsZeroMinors).toBe(true)
    expect(result.lines.map(line => line.key)).toEqual(['0.10', '0.9', '0.1'])
  })

  it('keeps the 0.x history as one line once the package reached 1.0.0', () => {
    const result = groupReleaseLines(
      entries(['1.0.0', '0.12.0', '0.11.4', '0.1.0']),
      { latest: '1.0.0' },
      NOW,
    )

    expect(result.splitsZeroMinors).toBe(false)
    expect(result.lines.map(line => [line.key, line.head])).toEqual([
      ['1', '1.0.0'],
      ['0', '0.12.0'],
    ])
  })

  it('uses the newest version that is not deprecated as head', () => {
    const result = groupReleaseLines(
      entries(['1.2.0', '1.1.0', '1.0.0'], { deprecated: ['1.2.0'] }),
      { latest: '1.1.0' },
      NOW,
    )

    expect(result.lines[0]).toMatchObject({ head: '1.1.0', isDeprecated: false })
  })

  it('shows the four newest lines and collapses the rest', () => {
    const versions = ['7.0.0', '6.0.0', '5.0.0', '4.0.0', '3.0.0', '2.0.0', '1.0.0']

    expect(summarize(groupReleaseLines(entries(versions), { latest: '7.0.0' }, NOW))).toEqual({
      visible: ['7.0.0', '6.0.0', '5.0.0', '4.0.0'],
      older: ['3', '2', '1'],
    })
  })

  it('does not collapse a single leftover line', () => {
    const versions = ['5.0.0', '4.0.0', '3.0.0', '2.0.0', '1.0.0']

    expect(summarize(groupReleaseLines(entries(versions), { latest: '5.0.0' }, NOW)).older).toEqual(
      [],
    )
  })

  it('keeps maintained lines visible, up to eight', () => {
    const versions = Array.from({ length: 12 }, (_, index) => `${12 - index}.0.0`)
    const distTags = {
      latest: '12.0.0',
      ...Object.fromEntries(
        versions.slice(1).map(version => [`v${version.split('.')[0]}-lts`, version]),
      ),
    }

    expect(summarize(groupReleaseLines(entries(versions), distTags, NOW))).toEqual({
      visible: versions.slice(0, 8),
      older: ['4', '3', '2', '1'],
    })
  })

  it('exceeds eight lines only for latest or a single leftover line', () => {
    const versions = Array.from({ length: 12 }, (_, index) => `${12 - index}.0.0`)
    const deepLatest = groupReleaseLines(entries(versions), { latest: '3.0.0' }, NOW)
    const leftover = groupReleaseLines(
      entries(versions.slice(3), { recent: versions }),
      { latest: '9.0.0' },
      NOW,
    )

    expect(summarize(deepLatest)).toEqual({ visible: versions.slice(0, 10), older: ['2', '1'] })
    expect(summarize(leftover)).toEqual({ visible: versions.slice(3), older: [] })
  })

  it('counts a release within a year as maintenance', () => {
    const versions = ['7.0.0', '6.0.0', '5.0.0', '4.0.0', '3.0.0', '2.0.0', '1.0.0']
    const result = groupReleaseLines(
      entries(versions, { recent: ['2.0.0'] }),
      { latest: '7.0.0' },
      NOW,
    )

    expect(summarize(result).older).toEqual([])
  })

  it('does not count TypeScript version tags as maintenance', () => {
    const versions = ['7.0.0', '6.0.0', '5.0.0', '4.0.0', '3.0.0', '2.0.0', '1.0.0']
    const result = groupReleaseLines(
      entries(versions),
      { 'latest': '7.0.0', 'ts4.0': '2.0.0' },
      NOW,
    )

    expect(summarize(result).older).toEqual(['3', '2', '1'])
  })

  it('collapses deprecated lines of a package that is not deprecated', () => {
    const versions = ['10.0.0', '9.0.0', '8.0.0', '7.0.0', '6.0.0']
    const result = groupReleaseLines(
      entries(versions, { deprecated: ['9.0.0', '8.0.0', '7.0.0', '6.0.0'] }),
      { latest: '10.0.0', maintenance: '9.0.0' },
      NOW,
    )

    expect(summarize(result)).toEqual({ visible: ['10.0.0'], older: ['9', '8', '7', '6'] })
  })

  it('collapses deprecated lines when only the newest lines are deprecated', () => {
    const versions = ['7.0.0', '6.0.0', '5.0.0', '4.0.0', '3.0.0', '2.0.0', '1.0.0']
    const result = groupReleaseLines(
      entries(versions, { deprecated: ['7.0.0', '6.0.0', '5.0.0', '4.0.0'] }),
      { latest: '7.0.0' },
      NOW,
    )

    expect(summarize(result)).toEqual({
      visible: ['7.0.0', '6.0.0', '5.0.0', '4.0.0', '3.0.0', '2.0.0', '1.0.0'],
      older: [],
    })
  })

  it('keeps deprecated lines visible when the whole package is deprecated', () => {
    const versions = ['2.0.0', '1.0.0', '0.1.0']
    const result = groupReleaseLines(
      entries(versions, { deprecated: versions }),
      { latest: '2.0.0' },
      NOW,
    )

    expect(summarize(result)).toEqual({ visible: ['2.0.0', '1.0.0', '0.1.0'], older: [] })
  })

  it('shows lines ahead of latest first', () => {
    const versions = ['59.0.0', '58.1.0', '57.0.0', '56.0.0', '55.0.0', '54.0.0']
    const result = groupReleaseLines(entries(versions), { latest: '58.1.0', next: '59.0.0' }, NOW)

    expect(summarize(result).visible).toEqual(['59.0.0', '58.1.0', '57.0.0', '56.0.0'])
  })

  it('moves deprecated lines ahead of latest to the end', () => {
    const versions = ['1000.0.0', '0.89.1', '0.88.2', '0.87.1', '0.86.3', '0.85.3', '0.84.1']
    const result = groupReleaseLines(
      entries(versions, { deprecated: ['1000.0.0'] }),
      { latest: '0.89.1' },
      NOW,
    )

    expect(summarize(result)).toEqual({
      visible: ['0.89.1', '0.88.2', '0.87.1', '0.86.3'],
      older: ['0.85', '0.84', '1000'],
    })
  })

  it('anchors on the newest stable version when latest is a prerelease', () => {
    const versions = ['27.0.0-alpha.0', '26.1.0', '25.0.0', '24.0.0', '23.0.0', '22.0.0', '21.0.0']
    const result = groupReleaseLines(entries(versions), { latest: '27.0.0-alpha.0' }, NOW)

    expect(summarize(result).visible).toEqual(['26.1.0', '25.0.0', '24.0.0', '23.0.0'])
  })

  it('returns no lines without stable versions', () => {
    expect(groupReleaseLines(entries(['1.0.0-beta.1']), { latest: '1.0.0-beta.1' }, NOW)).toEqual({
      computedAt: NOW,
      lines: [],
      prereleaseChannelCount: 1,
      splitsZeroMinors: false,
      taggedChannelVersionCounts: { '1:beta': 1 },
      visibleCount: 0,
    })
  })
})

describe('summarizeReleaseLines', () => {
  it('keeps the visible lines without versions and the keys of older ones', () => {
    const versions = ['7.0.0', '6.0.0', '5.0.0', '4.0.0', '3.0.0', '2.0.0', '1.0.0']
    const summary = summarizeReleaseLines(
      groupReleaseLines(entries(versions), { latest: '7.0.0' }, NOW),
    )

    expect(summary).toEqual({
      computedAt: NOW,
      lines: [
        { head: '7.0.0', isDeprecated: false, key: '7', versionCount: 1 },
        { head: '6.0.0', isDeprecated: false, key: '6', versionCount: 1 },
        { head: '5.0.0', isDeprecated: false, key: '5', versionCount: 1 },
        { head: '4.0.0', isDeprecated: false, key: '4', versionCount: 1 },
      ],
      olderKeys: ['3', '2', '1'],
      prereleaseChannelCount: 0,
      splitsZeroMinors: false,
      taggedChannelVersionCounts: {},
    })
  })

  it('counts prerelease channels, with all snapshot builds as one', () => {
    const versions = [
      '2.0.0',
      '3.0.0-beta.1',
      '3.0.0-beta.2',
      '3.0.0-rc.0',
      '0.0.0-pr-1',
      '0.0.0-pr-2',
    ]
    const summary = summarizeReleaseLines(
      groupReleaseLines(entries(versions), { latest: '2.0.0' }, NOW),
    )

    expect(summary.prereleaseChannelCount).toBe(3)
  })

  it('counts the versions of tagged prerelease channels', () => {
    const versions = ['2.0.0', '3.0.0-alpha.1', '3.0.0-beta.1', '3.0.0-beta.2', '3.0.0-rc.0']
    const summary = summarizeReleaseLines(
      groupReleaseLines(
        entries(versions),
        { latest: '2.0.0', beta: '3.0.0-beta.2', next: '3.0.0-rc.0' },
        NOW,
      ),
    )

    expect(summary.taggedChannelVersionCounts).toEqual({ '3:beta': 2, '3:rc': 1 })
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
