import * as v from 'valibot'
import { DIRECT_DEPS_HEALTH_MAX } from '#shared/utils/constants'
import { PackageNameSchema } from './package'

export const DirectDepsHealthBodySchema = v.object({
  dependencies: v.pipe(
    v.record(PackageNameSchema, v.string()),
    v.check(
      deps => Object.keys(deps).length <= DIRECT_DEPS_HEALTH_MAX,
      `Too many dependencies (max ${DIRECT_DEPS_HEALTH_MAX})`,
    ),
  ),
})
