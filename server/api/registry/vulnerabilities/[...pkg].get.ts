import { defineCachedHandler } from 'nitro/cache'
import { getRouterParam } from 'nitro/h3'
import { createError } from 'nuxt/server'
import * as v from 'valibot'
import { PackageRouteParamsSchema } from '#shared/schemas/package'
import { CACHE_MAX_AGE_FIVE_MINUTES } from '#shared/utils/constants'

/**
 * GET /api/registry/vulnerabilities/:name or /api/registry/vulnerabilities/:name/v/:version
 *
 * Analyze entire dependency tree for vulnerabilities and deprecated dependencies.
 * I does not rename this endpoint for backward compatibility.
 */
export default defineCachedHandler(
  async event => {
    const pkgParamSegments = getRouterParam(event, 'pkg')?.split('/') ?? []
    const { rawPackageName, rawVersion } = parsePackageParams(pkgParamSegments)

    try {
      const { packageName, version: requestedVersion } = v.parse(PackageRouteParamsSchema, {
        packageName: decodeURIComponent(rawPackageName),
        version: rawVersion,
      })

      // If no version specified, resolve to latest using fast-npm-meta (lightweight)
      let version: string | undefined = requestedVersion
      if (!version) {
        const latestVersion = await fetchLatestVersionWithFallback(packageName)
        if (!latestVersion) {
          throw createError({
            statusCode: 404,
            message: 'No latest version found',
          })
        }
        version = latestVersion
      }

      // The full package list is only needed by the dependency-tree endpoint
      const { packages: _packages, ...analysis } = await analyzeDependencyTree(packageName, version)
      return analysis
    } catch (error: unknown) {
      handleApiError(error, {
        statusCode: 502,
        message: 'Failed to analyze vulnerabilities',
      })
    }
  },
  {
    // Short response cache (matching the /api/** ISR rule) so freshness is
    // governed by the analyzeDependencyTree function cache, which keeps
    // complete results for an hour but revalidates degraded ones quickly
    maxAge: CACHE_MAX_AGE_FIVE_MINUTES,
    swr: true,
    getKey: event => {
      const pkg = getRouterParam(event, 'pkg') ?? ''
      return `vulnerabilities:v2:${pkg.replace(/\/+$/, '').trim()}`
    },
  },
)
