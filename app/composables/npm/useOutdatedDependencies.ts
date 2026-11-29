import type { PackageVersionsInfo } from 'fast-npm-meta'
import { getVersionsBatch } from 'fast-npm-meta'
import { difference, findMaxSatisfying, getMajor, getMinor, isGreaterThan, isStable } from 'verkit'
import { parseDependencyVersion } from '#shared/utils/npm'
import {
  type OutdatedDependencyInfo,
  constraintIncludesPrerelease,
} from '~/utils/npm/outdated-dependencies'

const BATCH_SIZE = 50

function resolveOutdated(
  versions: string[],
  latestTag: string,
  constraint: string,
): OutdatedDependencyInfo | null {
  if (constraint === 'latest') {
    return {
      resolved: latestTag,
      latest: latestTag,
      majorsBehind: 0,
      minorsBehind: 0,
      diffType: null,
    }
  }

  let filteredVersions = versions
  if (!constraintIncludesPrerelease(constraint)) {
    filteredVersions = versions.filter(v => isStable(v))
  }

  const resolved = findMaxSatisfying(filteredVersions, constraint)
  if (!resolved) return null

  if (resolved === latestTag) return null

  // Resolved is newer than latest (e.g. ^2.0.0-rc when latest is 1.x)
  if (isGreaterThan(resolved, latestTag)) {
    return null
  }

  const diffType = difference(resolved, latestTag)
  const majorsBehind = getMajor(latestTag) - getMajor(resolved)
  const minorsBehind = majorsBehind === 0 ? getMinor(latestTag) - getMinor(resolved) : 0

  return {
    resolved,
    latest: latestTag,
    majorsBehind,
    minorsBehind,
    diffType,
  }
}

/**
 * Check for outdated dependencies via fast-npm-meta batch version lookups.
 * Returns a reactive map of dependency name to outdated info.
 */
export function useOutdatedDependencies(
  dependencies: MaybeRefOrGetter<Record<string, string> | undefined>,
) {
  const outdated = shallowRef<Record<string, OutdatedDependencyInfo>>({})

  async function fetchOutdatedInfo(deps: Record<string, string> | undefined) {
    if (!deps || Object.keys(deps).length === 0) {
      outdated.value = {}
      return
    }

    // Resolve npm: aliases and filter out non-semver constraints
    const resolvedEntries = Object.entries(deps)
      .map(([key, value]) => {
        const parsed = parseDependencyVersion(value)
        return { key, realName: parsed.name ?? key, range: parsed.range }
      })
      .filter((e): e is typeof e & { range: string } => e.range !== null)

    if (resolvedEntries.length === 0) {
      outdated.value = {}
      return
    }

    const packageNames = [...new Set(resolvedEntries.map(e => e.realName))]

    const chunks: string[][] = []
    for (let i = 0; i < packageNames.length; i += BATCH_SIZE) {
      chunks.push(packageNames.slice(i, i + BATCH_SIZE))
    }
    const batchResults = await Promise.all(
      chunks.map(chunk => getVersionsBatch(chunk, { throw: false })),
    )
    const allVersionData = batchResults.flat()

    // Build a lookup map from package name to version data
    const versionMap = new Map<string, PackageVersionsInfo>()
    for (const data of allVersionData) {
      if ('error' in data) continue
      versionMap.set(data.name, data)
    }

    const results: Record<string, OutdatedDependencyInfo> = {}
    for (const { key, realName, range } of resolvedEntries) {
      const data = versionMap.get(realName)
      if (!data) continue

      const latestTag = data.distTags.latest
      if (!latestTag) continue

      const info = resolveOutdated(data.versions, latestTag, range)
      if (info) {
        results[key] = info
      }
    }

    outdated.value = results
  }

  watch(
    () => toValue(dependencies),
    deps => {
      fetchOutdatedInfo(deps).catch(() => {
        // Network failure or fast-npm-meta outage — leave stale results in place
      })
    },
    { immediate: true },
  )

  return outdated
}
