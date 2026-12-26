import type { PackagesHealthResult } from '#shared/types/dependency-analysis'
import { readValidatedBody } from 'nitro/h3'
import { defineHandler } from 'nuxt/server'
import * as v from 'valibot'
import { analyzePackages } from '#server/utils/dependency-analysis'
import { PackageReleaseSchema, PackagesHealthBodySchema } from '#shared/schemas/dependency-analysis'

/**
 * POST /api/registry/packages-health
 *
 * Report size, deprecation and vulnerabilities of exact package versions (no tree walk).
 */
export default defineHandler(async (event): Promise<PackagesHealthResult> => {
  const { packages } = await readValidatedBody(event, PackagesHealthBodySchema)
  const valid = packages.filter(pkg => v.is(PackageReleaseSchema, pkg))

  const result = await analyzePackages(valid)
  return { ...result, failedQueries: result.failedQueries + packages.length - valid.length }
})
