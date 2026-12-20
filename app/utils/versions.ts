import { compare, normalizeRange, satisfies, tryParse } from 'verkit'

/**
 * Utilities for handling npm package versions and dist-tags
 */

/** Parsed semver version components */
export interface ParsedVersion {
  major: number
  minor: number
  patch: number
  prerelease: string
}

/**
 * Parse a semver stable version string into its components
 * @param version - The version string (e.g., "1.2.3" or "1.0.0-beta.1")
 * @returns Parsed version object with major, minor, patch or null
 */
export function parseStableVersion(version: string): Omit<ParsedVersion, 'prerelease'> | null {
  const parsedVersion = tryParse(version)

  if (!parsedVersion || parsedVersion.prerelease?.length) {
    return null
  }

  return {
    major: parsedVersion.major,
    minor: parsedVersion.minor,
    patch: parsedVersion.patch,
  }
}

/**
 * Extract the prerelease channel from a version string
 * @param version - The version string (e.g., "1.0.0-beta.1")
 * @returns The channel name (e.g., "beta") or empty string for stable versions
 */
export function getPrereleaseChannel(version: string): string {
  const tag = tryParse(version)?.prerelease?.[0]
  if (!tag) return ''
  const match = String(tag).match(/^([a-z]+)/i)
  return match ? match[1]!.toLowerCase() : ''
}

/** Channel of `0.0.0-*` snapshot builds */
const SNAPSHOT_CHANNEL_KEY = '0.0.0'

/**
 * Priority order for well-known dist-tags.
 * Lower number = higher priority in display order.
 * Unknown tags fall back to Infinity and are sorted by publish date descending.
 */
const TAG_PRIORITY: Record<string, number> = {
  latest: 0,
  stable: 1,
  rc: 2,
  beta: 3,
  next: 4,
  alpha: 5,
  canary: 6,
  nightly: 7,
  experimental: 8,
  legacy: 9,
}

/**
 * Get the display priority for a dist-tag.
 * Uses fuzzy matching so e.g. "v2-legacy" matches "legacy".
 * @param tag - The tag name (e.g., "beta", "v2-legacy")
 * @returns Numeric priority (lower = higher priority); Infinity for unknown tags
 */
function getTagPriority(tag: string | undefined): number {
  if (!tag) return Infinity
  for (const [key, priority] of Object.entries(TAG_PRIORITY)) {
    if (tag.toLowerCase().includes(key)) return priority
  }
  return Infinity
}

/**
 * Compare two tagged version rows for display ordering.
 * Sorts by minimum tag priority first; falls back to publish date descending.
 * @param rowA - First row
 * @param rowB - Second row
 * @param versionTimes - Map of version string to ISO publish time
 * @returns Negative/zero/positive comparator value
 */
export function compareTagRows(
  rowA: TaggedVersionRow,
  rowB: TaggedVersionRow,
  versionTimes: Record<string, string>,
): number {
  const priorityA = Math.min(...rowA.tags.map(getTagPriority))
  const priorityB = Math.min(...rowB.tags.map(getTagPriority))
  if (priorityA !== priorityB) return priorityA - priorityB
  const timeA = versionTimes[rowA.version] ?? ''
  const timeB = versionTimes[rowB.version] ?? ''
  return timeB.localeCompare(timeA)
}

/**
 * Compare two version group keys for display ordering.
 * Sorts by major descending, then by minor descending for 0.x groups.
 * @param a - Group key (e.g. "1", "0.9")
 * @param b - Group key (e.g. "2", "0.10")
 * @returns Negative/zero/positive comparator value
 */
export function compareVersionGroupKeys(a: string, b: string): number {
  const [majorA, minorA] = a.split('.').map(Number)
  const [majorB, minorB] = b.split('.').map(Number)
  if (majorA !== majorB) return (majorB ?? 0) - (majorA ?? 0)
  return (minorB ?? -1) - (minorA ?? -1)
}

/**
 * Build a map from version strings to their associated dist-tags
 * Handles the case where multiple tags point to the same version
 * @param distTags - Object mapping tag names to version strings
 * @returns Map from version to sorted array of tags
 */
export function buildVersionToTagsMap(distTags: Record<string, string>): Map<string, string[]> {
  const map = new Map<string, string[]>()

  for (const [tag, version] of Object.entries(distTags)) {
    const existing = map.get(version)
    if (existing) {
      existing.push(tag)
    } else {
      map.set(version, [tag])
    }
  }

  // Sort tags within each version
  for (const tags of map.values()) {
    tags.sort((a, b) => {
      if (a === 'latest') return -1
      if (b === 'latest') return 1
      return a.localeCompare(b)
    })
  }

  return map
}

/** A tagged version row for display */
export interface TaggedVersionRow {
  /** Unique identifier for the row */
  id: string
  /** Primary tag (first in sorted order, used for expand/collapse) */
  primaryTag: string
  /** All tags for this version */
  tags: string[]
  /** The version string */
  version: string
}

/**
 * Build deduplicated rows for tagged versions
 * Each unique version appears once with all its tags
 * @param distTags - Object mapping tag names to version strings
 * @returns Array of rows sorted by version (descending)
 */
export function buildTaggedVersionRows(distTags: Record<string, string>): TaggedVersionRow[] {
  const versionToTags = buildVersionToTagsMap(distTags)

  return Array.from(versionToTags.entries())
    .map(([version, tags]) => ({
      id: `version:${version}`,
      primaryTag: tags[0]!,
      tags,
      version,
    }))
    .sort((a, b) => compare(b.version, a.version))
}

/**
 * Get a grouping key for a version that handles 0.x versions specially.
 *
 * Per semver spec, versions below 1.0.0 can have breaking changes in minor bumps,
 * so 0.9.x should be in a separate group from 0.10.x.
 *
 * @param version - The version string (e.g., "0.9.3", "1.2.3")
 * @returns A grouping key string (e.g., "0.9", "1")
 */
export function getVersionGroupKey(version: string): string {
  const parsed = tryParse(version)
  if (!parsed) return '0.0'
  if (parsed.major === 0) {
    // For 0.x versions, group by major.minor
    return `0.${parsed.minor}`
  }
  // For 1.x+, group by major only
  return String(parsed.major)
}

/**
 * Get a display label for a version group key.
 *
 * @param groupKey - The group key from getVersionGroupKey()
 * @returns A display label (e.g., "0.9.x", "1.x")
 */
export function getVersionGroupLabel(groupKey: string): string {
  return `${groupKey}.x`
}

/**
 * Check if two versions belong to the same version group.
 *
 * For versions >= 1.0.0, same major = same group.
 * For versions < 1.0.0, same major.minor = same group.
 *
 * @param versionA - First version string
 * @param versionB - Second version string
 * @returns true if both versions are in the same group
 */
export function isSameVersionGroup(versionA: string, versionB: string): boolean {
  return getVersionGroupKey(versionA) === getVersionGroupKey(versionB)
}

/** Prerelease versions that share a version group and channel, like the `8.x` betas */
export interface PrereleaseChannel {
  /** Most recently published tagged version, or the most recent one without tags */
  head: string
  /** Channel key (e.g. `8:beta`, or `0.0.0` for snapshot builds) */
  key: string
  /** Display label (e.g. `8.x beta`) */
  label: string
  /** Versions of the channel, most recently published first */
  versions: string[]
}

/**
 * Group prerelease versions into channels by version group and prerelease identifier.
 * Versions are ordered by publish date, since builds like `19.3.0-canary-<sha>` don't sort by semver.
 * @param entries - Versions with their publish time; stable versions are ignored
 * @param distTags - Object mapping tag names to version strings
 * @returns Channels sorted by their head version, descending
 */
export function groupPrereleaseChannels(
  entries: Iterable<{ time?: string; version: string }>,
  distTags: Record<string, string>,
): PrereleaseChannel[] {
  const byKey = new Map<string, { time?: string; version: string }[]>()
  for (const entry of entries) {
    const key = getPrereleaseChannelKey(entry.version)
    if (!key) continue
    const channelEntries = byKey.get(key)
    if (channelEntries) channelEntries.push(entry)
    else byKey.set(key, [entry])
  }

  const taggedVersions = new Set(Object.values(distTags))
  return Array.from(byKey.entries(), ([key, channelEntries]) => {
    channelEntries.sort(
      (a, b) => (b.time ?? '').localeCompare(a.time ?? '') || compare(b.version, a.version),
    )
    const versions = channelEntries.map(entry => entry.version)
    const [groupKey = '', channel = ''] = key.split(':')
    return {
      head: versions.find(version => taggedVersions.has(version)) ?? versions[0]!,
      key,
      label:
        key === SNAPSHOT_CHANNEL_KEY ? key : `${getVersionGroupLabel(groupKey)} ${channel}`.trim(),
      versions,
    }
  }).sort((a, b) => compare(b.head, a.head))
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
  return `${getVersionGroupKey(version)}:${getPrereleaseChannel(version)}`
}

/**
 * Check whether a prerelease is ahead of the stable release: newer by version or by publish date.
 * Canary builds of the current minor (`19.3.0-canary-…` after `19.3.1`) are only newer by date.
 * @param version - The prerelease version
 * @param anchor - The stable version the package is on, usually `latest`
 * @param time - Publish times by version
 */
export function isUpcomingPrerelease(
  version: string,
  anchor: string | null,
  time: Record<string, string>,
): boolean {
  if (!anchor) return true
  if (compare(version, anchor) > 0) return true
  const publishedAt = time[version]
  const anchorPublishedAt = time[anchor]
  return (
    !!publishedAt && !!anchorPublishedAt && Date.parse(publishedAt) > Date.parse(anchorPublishedAt)
  )
}

/**
 * Filter versions by a semver range string.
 *
 * @param versions - Array of version strings to filter
 * @param range - A semver range string (e.g., "^3.0.0", ">=2.0.0 <3.0.0")
 * @returns Set of version strings that satisfy the range.
 *   Returns all versions if range is empty/whitespace.
 *   Returns empty set if range is invalid.
 */
export function filterVersions(versions: string[], range: string): Set<string> {
  const trimmed = range.trim()
  if (trimmed === '') {
    return new Set(versions)
  }

  if (!normalizeRange(trimmed)) {
    return new Set()
  }

  const matched = new Set<string>()
  for (const v of versions) {
    if (satisfies(v, trimmed, { includePrerelease: true })) {
      matched.add(v)
    }
  }
  return matched
}
