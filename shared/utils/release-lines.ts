import { compare, tryParse } from 'verkit'

/** Release lines that are always listed when a package has that many */
const MIN_VISIBLE_LINES = 4

/** Release lines listed before the rest collapse into "Older versions" */
const MAX_VISIBLE_LINES = 8

/** A release line with a publish this recent still counts as maintained */
const MAINTAINED_WINDOW_MS = 365 * 24 * 60 * 60 * 1000

/** `@types/*` tags (`ts5.4`) that pin old versions per TypeScript release, not maintained lines */
const TYPESCRIPT_TAG_RE = /^ts\d+\.\d+$/

const PRERELEASE_CHANNEL_RE = /^([a-z]+)/i

/** Channel of `0.0.0-*` snapshot builds */
export const SNAPSHOT_CHANNEL_KEY = '0.0.0'

/**
 * Groups the stable versions of a package into release lines, newest first.
 *
 * A release line is a major (`7.x`), or a minor while the package is still on `0.x` (`0.9.x`),
 * since minors are breaking there. Once a package has reached `1.0.0`, its whole `0.x` history
 * is one line. Prereleases are left out: they belong to channels, not release lines.
 *
 * The visible lines are one unbroken range from the newest line. It reaches down to the `latest`
 * line, then to the oldest maintained line (a stable dist-tag points into it or it had a release
 * within a year), with at least {@link MIN_VISIBLE_LINES} lines and scanning at most
 * {@link MAX_VISIBLE_LINES}. Deprecated lines only count when the whole package is deprecated.
 * The range only exceeds {@link MAX_VISIBLE_LINES} to reach `latest` or to include a single
 * leftover line.
 */
export function groupReleaseLines(
  entries: ReleaseLineEntry[],
  distTags: Record<string, string>,
  now = Date.now(),
): ReleaseLines {
  const stableEntries = entries.filter(entry => isStableVersion(entry.version))
  const anchor = getAnchorVersion(stableEntries, distTags)
  const channelVersionCounts = new Map<string, number>()
  for (const { version } of entries) {
    const key = getPrereleaseChannelKey(version)
    if (key) channelVersionCounts.set(key, (channelVersionCounts.get(key) ?? 0) + 1)
  }
  const prereleaseChannelCount = channelVersionCounts.size
  const taggedChannelKeys = new Set(Object.values(distTags).map(getPrereleaseChannelKey))
  const taggedChannelVersionCounts = Object.fromEntries(
    [...channelVersionCounts].filter(([key]) => taggedChannelKeys.has(key)),
  )
  if (!anchor) {
    return {
      computedAt: now,
      lines: [],
      prereleaseChannelCount,
      splitsZeroMinors: false,
      taggedChannelVersionCounts,
      visibleCount: 0,
    }
  }

  const splitsZeroMinors = tryParse(anchor)?.major === 0
  const entriesByKey = new Map<string, ReleaseLineEntry[]>()
  for (const entry of stableEntries) {
    const key = getReleaseLineKey(entry.version, splitsZeroMinors)!
    const lineEntries = entriesByKey.get(key)
    if (lineEntries) lineEntries.push(entry)
    else entriesByKey.set(key, [entry])
  }

  const stableTagVersions = new Set(
    Object.entries(distTags)
      .filter(([tag, version]) => !TYPESCRIPT_TAG_RE.test(tag) && isStableVersion(version))
      .map(([, version]) => version),
  )
  const sortedLines = Array.from(entriesByKey.entries(), ([key, lineEntries]) => {
    lineEntries.sort((a, b) => compare(b.version, a.version))
    const head = lineEntries.find(entry => !entry.deprecated) ?? lineEntries[0]!
    return {
      key,
      head: head.version,
      isDeprecated: !!head.deprecated,
      isMaintained:
        !head.deprecated &&
        lineEntries.some(
          entry =>
            stableTagVersions.has(entry.version) ||
            (!!entry.time && now - Date.parse(entry.time) < MAINTAINED_WINDOW_MS),
        ),
      versions: lineEntries.map(entry => entry.version),
    }
  }).sort((a, b) => compare(b.head, a.head))

  // Deprecated lines above `latest` are mistakes or abandoned majors, so they go last
  const anchorKey = getReleaseLineKey(anchor, splitsZeroMinors)
  const sortedAnchorIndex = sortedLines.findIndex(line => line.key === anchorKey)
  const isAbandonedAhead = (line: (typeof sortedLines)[number], index: number) =>
    index < sortedAnchorIndex && line.isDeprecated
  const lines = [
    ...sortedLines.filter((line, index) => !isAbandonedAhead(line, index)),
    ...sortedLines.filter(isAbandonedAhead),
  ]

  const anchorIndex = lines.findIndex(line => line.key === anchorKey)
  // When the whole package is deprecated, deprecated lines are all there is to show
  const isPackageDeprecated = lines.every(line => line.isDeprecated)
  const isActive = (line: ReleaseLine) => isPackageDeprecated || !line.isDeprecated
  let visibleCount = anchorIndex + 1
  let activeCount = lines.slice(0, visibleCount).filter(isActive).length
  for (let index = visibleCount; index < MAX_VISIBLE_LINES && index < lines.length; index++) {
    const line = lines[index]!
    if (!isActive(line)) continue
    if (activeCount < MIN_VISIBLE_LINES || line.isMaintained) {
      visibleCount = index + 1
      activeCount++
    }
  }
  // A single leftover line reads better as a row than as an "Older versions" group of one
  if (lines.length - visibleCount === 1) visibleCount = lines.length

  return {
    computedAt: now,
    lines: lines.map(({ isMaintained: _isMaintained, ...line }) => line),
    prereleaseChannelCount,
    splitsZeroMinors,
    taggedChannelVersionCounts,
    visibleCount,
  }
}

/**
 * Trims release lines down to what a package page needs before all versions are loaded:
 * the visible lines with a version count instead of their version lists, and the keys of the older ones.
 */
export function summarizeReleaseLines({
  computedAt,
  lines,
  prereleaseChannelCount,
  splitsZeroMinors,
  taggedChannelVersionCounts,
  visibleCount,
}: ReleaseLines): ReleaseLinesSummary {
  return {
    computedAt,
    lines: lines.slice(0, visibleCount).map(({ head, isDeprecated, key, versions }) => ({
      head,
      isDeprecated,
      key,
      versionCount: versions.length,
    })),
    olderKeys: lines.slice(visibleCount).map(line => line.key),
    prereleaseChannelCount,
    splitsZeroMinors,
    taggedChannelVersionCounts,
  }
}

/**
 * Gets the release line a stable version belongs to.
 * @param version - The version string (e.g. `7.5.2`, `0.9.3`)
 * @param splitZeroMinors - Whether `0.x` minors are lines of their own
 * @returns The line key (e.g. `7`, `0.9` or `0`), or `null` for prereleases and invalid versions
 */
export function getReleaseLineKey(version: string, splitZeroMinors: boolean): string | null {
  const parsed = tryParse(version)
  if (!parsed || parsed.prerelease?.length) return null
  return getLineKey(parsed, splitZeroMinors)
}

/**
 * Get the channel key of a prerelease version.
 * All `0.0.0-*` versions are one channel: they are snapshot builds, named after a branch or feature.
 * @param version - The version string (e.g. `8.0.0-beta.3`)
 * @returns The channel key (e.g. `8:beta` or `0.0.0`), or `null` for stable and invalid versions
 */
export function getPrereleaseChannelKey(version: string): string | null {
  const parsed = tryParse(version)
  if (!parsed?.prerelease?.length) return null
  if (parsed.major === 0 && parsed.minor === 0 && parsed.patch === 0) return SNAPSHOT_CHANNEL_KEY
  return `${getLineKey(parsed, true)}:${getPrereleaseChannel(version)}`
}

/**
 * Extract the prerelease channel from a version string
 * @param version - The version string (e.g., "1.0.0-beta.1")
 * @returns The channel name (e.g., "beta") or empty string for stable versions
 */
export function getPrereleaseChannel(version: string): string {
  const tag = tryParse(version)?.prerelease?.[0]
  if (!tag) return ''
  const match = String(tag).match(PRERELEASE_CHANNEL_RE)
  return match ? match[1]!.toLowerCase() : ''
}

/**
 * Gets the display label of a release line.
 * @param key - The line key from {@link getReleaseLineKey}
 * @returns The label (e.g. `7.x`, `0.9.x` or `0.x`)
 */
export function getReleaseLineLabel(key: string): string {
  return `${key}.x`
}

/**
 * Gets the version the release lines are anchored on: `latest` when it is stable,
 * otherwise the newest stable version that is not deprecated.
 */
export function getAnchorVersion(
  entries: ReleaseLineEntry[],
  distTags: Record<string, string>,
): string | null {
  const latest = distTags.latest
  if (latest && isStableVersion(latest)) return latest

  const stable = entries.filter(entry => isStableVersion(entry.version))
  const newest = stable.filter(entry => !entry.deprecated)
  const candidates = newest.length > 0 ? newest : stable
  return candidates.reduce<string | null>(
    (max, entry) => (max === null || compare(entry.version, max) > 0 ? entry.version : max),
    null,
  )
}

function getLineKey(parsed: { major: number; minor: number }, splitZeroMinors: boolean): string {
  return parsed.major === 0 && splitZeroMinors ? `0.${parsed.minor}` : String(parsed.major)
}

function isStableVersion(version: string): boolean {
  const parsed = tryParse(version)
  return !!parsed && !parsed.prerelease?.length
}

/** A published version, as much as release lines need to know about it */
export interface ReleaseLineEntry {
  deprecated?: string
  time?: string
  version: string
}

/** Stable versions of a package that share a major, or a minor below `1.0.0` */
export interface ReleaseLine {
  /** Newest version of the line that is not deprecated, or the newest one when all are */
  head: string
  /** Whether every version of the line is deprecated */
  isDeprecated: boolean
  /** Line key (e.g. `7`, `0.9` or `0`) */
  key: string
  /** Stable versions of the line, newest first */
  versions: string[]
}

export interface ReleaseLines {
  /** Time the lines were computed at, which decides what counts as maintained */
  computedAt: number
  /** All release lines, newest first */
  lines: ReleaseLine[]
  /** Number of prerelease channels the package has published */
  prereleaseChannelCount: number
  /** Whether `0.x` minors are lines of their own, as the package has not reached `1.0.0` */
  splitsZeroMinors: boolean
  /** Number of versions by channel key, for channels a dist-tag points into */
  taggedChannelVersionCounts: Record<string, number>
  /** Number of leading lines to show before the rest collapse */
  visibleCount: number
}

export interface ReleaseLinesSummary {
  /** Time the lines were computed at, which decides what counts as maintained */
  computedAt: number
  /** Visible release lines, newest first */
  lines: (Omit<ReleaseLine, 'versions'> & { versionCount: number })[]
  /** Keys of the lines that collapse into "Older versions", newest first */
  olderKeys: string[]
  /** Number of prerelease channels the package has published */
  prereleaseChannelCount: number
  /** Whether `0.x` minors are lines of their own */
  splitsZeroMinors: boolean
  /** Number of versions by channel key, for channels a dist-tag points into */
  taggedChannelVersionCounts: Record<string, number>
}
