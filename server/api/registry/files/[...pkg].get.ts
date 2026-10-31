import * as v from 'valibot'
import { PackageFileTreeQuerySchema } from '#shared/schemas/package'
import { isExactVersion } from '#shared/utils/npm'
import { createError, defineEventHandler, getQuery, getRouterParam } from 'nuxt/server'
import { setHeader } from 'nitro/h3'

const CACHE_CONTROL_IMMUTABLE =
  'public, max-age=0, s-maxage=31536000, stale-while-revalidate=31536000'
const CACHE_CONTROL_MUTABLE_VERSION = 'public, max-age=0, s-maxage=300'

function normalizeDirParam(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const trimmed = value.replace(/\/+$/, '')
  return trimmed === '' ? undefined : trimmed
}

/**
 * Returns a compact file tree slice for a package version.
 *
 * URL patterns:
 * - /api/registry/files/packageName/v/1.2.3 - root directory (or full tree for small packages)
 * - /api/registry/files/@scope/packageName/v/1.2.3 - scoped package
 *
 * Query parameters:
 * - dir: return immediate children of a specific directory
 * - expand: return the root tree with ancestor directories expanded down to this directory
 */
export default defineEventHandler(async event => {
  const pkgParamSegments = getRouterParam(event, 'pkg')?.split('/') ?? []
  const { rawPackageName, rawVersion } = parsePackageParams(pkgParamSegments)
  const query = getQuery(event)

  try {
    const { packageName, version, dir, expand } = v.parse(PackageFileTreeQuerySchema, {
      packageName: rawPackageName,
      version: rawVersion,
      dir: normalizeDirParam(query.dir),
      expand: normalizeDirParam(query.expand),
    })

    const jsDelivrData = await fetchFileTree(packageName, version)
    const tree = buildFileTreeSlice(jsDelivrData.files, { dir, expand })

    if (!tree) {
      throw createError({ status: 404, message: 'Directory not found' })
    }

    setHeader(
      event,
      'Cache-Control',
      isExactVersion(version) ? CACHE_CONTROL_IMMUTABLE : CACHE_CONTROL_MUTABLE_VERSION,
    )

    return {
      package: packageName,
      version,
      default: jsDelivrData.default ?? undefined,
      tree,
    } satisfies PackageFileTreeWireResponse
  } catch (error: unknown) {
    setHeader(event, 'Cache-Control', 'no-cache')
    handleApiError(error, {
      status: 502,
      message: ERROR_FILE_LIST_FETCH_FAILED,
    })
  }
})
