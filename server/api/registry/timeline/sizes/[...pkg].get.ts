import { getVersions } from 'fast-npm-meta'
import { defineCachedHandler } from 'nitro/cache'
import { getQuery, getRouterParam } from 'nitro/h3'
import { createError } from 'nuxt/server'
import { compare } from 'verkit'
import {
  parseTimelineSort,
  parseStableOnly,
  isStableVersion,
} from '~~/server/api/registry/timeline/[...pkg].get'

const DEFAULT_LIMIT = 25

/**
 * Max number of individual dependencies returned per version for the size
 * breakdown. Dependencies are sorted by size, so the largest are kept and the
 * long tail is dropped (the client folds the remainder into an "Other" segment).
 */
const MAX_BREAKDOWN_DEPENDENCIES = 30

export interface TimelineSizeDependency {
  name: string
  size: number
}

export interface TimelineSizeEntry {
  version: string
  totalSize: number
  dependencyCount: number
  /** Unpacked size of the package itself (bytes) */
  selfSize: number
  /** Largest individual dependencies by unpacked self size (deep, deduped) */
  dependencies: TimelineSizeDependency[]
}

export interface TimelineSizeResponse {
  sizes: TimelineSizeEntry[]
}

/**
 * Returns install sizes for a page of timeline versions.
 *
 * Uses the same offset/limit and sort order as the timeline endpoint so the
 * client can pair results by position.
 *
 * Examples:
 * - /api/registry/timeline/sizes/packageName?offset=0&limit=25
 * - /api/registry/timeline/sizes/@scope/packageName?offset=0&limit=25
 */
export default defineCachedHandler(
  async event => {
    const pkgParam = getRouterParam(event, 'pkg')
    if (!pkgParam) {
      throw createError({ statusCode: 404, message: 'Package name is required' })
    }

    let packageName: string
    try {
      packageName = decodeURIComponent(pkgParam)
    } catch {
      throw createError({ statusCode: 400, message: 'Invalid package name encoding' })
    }

    const query = getQuery(event)
    const offset = Math.max(0, Number(query.offset) || 0)
    const limit = Math.max(1, Math.min(100, Number(query.limit) || DEFAULT_LIMIT))
    const sort = parseTimelineSort(query.sort)
    const stableOnly = parseStableOnly(query['stable-only'])
    const frozenHistory = parseFrozenHistory(query['frozen-history'])

    try {
      const { versions, time, distTags } = await getVersions(packageName)

      // Must mirror the timeline endpoint's ordering so a given offset/limit page
      // covers the same versions the client is displaying.
      const allVersions = versions.filter(v => time[v] && (!stableOnly || isStableVersion(v)))

      if (sort === 'semver') {
        allVersions.sort((a, b) => compare(b, a))
      } else {
        allVersions.sort((a, b) => Date.parse(time[b]!) - Date.parse(time[a]!))
      }

      const pageVersions = allVersions.slice(offset, offset + limit)

      // With frozen history, each version is sized against the registry as it
      // was while that version was current.
      const results = await Promise.allSettled(
        pageVersions.map(
          async v =>
            await calculateInstallSize(
              packageName,
              v,
              frozenHistory
                ? getDependenciesResolutionLimitPure(v, versions, time, distTags.latest)
                : undefined,
            ),
        ),
      )

      const sizes: TimelineSizeEntry[] = []
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value.totalSize > 0) {
          sizes.push({
            version: result.value.version,
            totalSize: result.value.totalSize,
            dependencyCount: result.value.dependencyCount,
            selfSize: result.value.selfSize,
            dependencies: result.value.dependencies
              .slice(0, MAX_BREAKDOWN_DEPENDENCIES)
              .map(dep => ({ name: dep.name, size: dep.size })),
          })
        }
      }

      return { sizes } satisfies TimelineSizeResponse
    } catch (error: unknown) {
      handleApiError(error, {
        statusCode: 502,
        message: `Failed to fetch install sizes for ${packageName}`,
      })
    }
  },
  {
    maxAge: CACHE_MAX_AGE_FIVE_MINUTES,
    swr: true,
    allowQuery: ['offset', 'limit', 'sort', 'stable-only', 'frozen-history'],
    getKey: event => {
      const query = getQuery(event)
      const offset = Math.max(0, Number(query.offset) || 0)
      const limit = Math.max(1, Math.min(100, Number(query.limit) || DEFAULT_LIMIT))
      const sort = parseTimelineSort(query.sort)
      const stableOnly = parseStableOnly(query['stable-only'])
      const frozenHistory = parseFrozenHistory(query['frozen-history'])
      return `install-size-timeline:v3:${getRouterParam(event, 'pkg')}:${sort}:${stableOnly}:${frozenHistory}:${offset}:${limit}`
    },
  },
)
