import * as v from 'valibot'
import { DIRECT_DEPS_HEALTH_MAX } from '#shared/utils/constants'
import { PackageNameSchema, VersionSchema } from './package'

export const DirectDepsHealthBodySchema = v.object({
  dependencies: v.pipe(
    v.record(PackageNameSchema, v.string()),
    v.check(
      deps => Object.keys(deps).length <= DIRECT_DEPS_HEALTH_MAX,
      `Too many dependencies (max ${DIRECT_DEPS_HEALTH_MAX})`,
    ),
  ),
})

export const PackageReleaseSchema = v.object({ name: PackageNameSchema, version: VersionSchema })

/** Names and versions are validated in the handler, so an invalid one does not fail the request */
export const PackagesHealthBodySchema = v.object({
  packages: v.pipe(
    v.array(v.object({ name: v.string(), version: v.string() })),
    v.maxLength(DIRECT_DEPS_HEALTH_MAX, `Too many packages (max ${DIRECT_DEPS_HEALTH_MAX})`),
  ),
})
