import * as v from 'valibot'
import { PackageRouteParamsSchema } from '#shared/schemas/package'
import { CACHE_MAX_AGE_ONE_HOUR, ERROR_DEPENDENCY_TREE_FAILED } from '#shared/utils/constants'

/**
 * GET /api/registry/dependency-tree/:name/v/:version
 *
 * Every package in the dependency tree, with its vulnerable and deprecated packages.
 */
export default defineCachedEventHandler(
  async event => {
    const pkgParamSegments = getRouterParam(event, 'pkg')?.split('/') ?? []
    const { rawPackageName, rawVersion } = parsePackageParams(pkgParamSegments)

    try {
      const { packageName, version } = v.parse(v.required(PackageRouteParamsSchema), {
        packageName: decodeURIComponent(rawPackageName),
        version: rawVersion,
      })

      const tree = await analyzeDependencyTree(packageName, version)
      if (tree.packages.length === 0) {
        throw createError({ statusCode: 502, message: ERROR_DEPENDENCY_TREE_FAILED })
      }
      return tree
    } catch (error: unknown) {
      handleApiError(error, {
        statusCode: 502,
        message: ERROR_DEPENDENCY_TREE_FAILED,
      })
    }
  },
  {
    maxAge: CACHE_MAX_AGE_ONE_HOUR,
    swr: true,
    getKey: event => {
      const pkg = getRouterParam(event, 'pkg') ?? ''
      return `dependency-tree:v2:${pkg.replace(/\/+$/, '').trim()}`
    },
  },
)
