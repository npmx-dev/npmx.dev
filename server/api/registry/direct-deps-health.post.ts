import type { DirectDependencyHealthResult } from '#shared/types/dependency-analysis'
import { defineHandler, readBody } from 'nuxt/server'
import * as v from 'valibot'
import { analyzeDirectDependencyHealth } from '#server/utils/dependency-analysis'
import { DirectDepsHealthBodySchema } from '#shared/schemas/dependency-analysis'

/**
 * POST /api/registry/direct-deps-health
 *
 * Resolve declared dependency ranges and report which packages are vulnerable
 * or deprecated at the resolved version (direct packages only — no tree walk).
 */
export default defineHandler(async (event): Promise<DirectDependencyHealthResult> => {
  const body = v.parse(DirectDepsHealthBodySchema, await readBody(event))
  return await analyzeDirectDependencyHealth(body.dependencies)
})
