import type { ContributorProfile } from '#shared/types/contributors'
import { getRouterParam } from 'nitro/h3'
import { defineHandler } from 'nuxt/server'
import * as v from 'valibot'
import { fetchContributorProfile } from '#server/utils/contributor-stats'
import { handleApiError } from '#server/utils/error-handler'
import { ContributorParamsSchema } from '#shared/schemas/user'
import { ERROR_CONTRIBUTOR_STATS_FAILED } from '#shared/utils/constants'

export default defineHandler(async (event): Promise<ContributorProfile> => {
  try {
    const { username } = v.parse(ContributorParamsSchema, {
      username: getRouterParam(event, 'username'),
    })
    return await fetchContributorProfile(event, username)
  } catch (error: unknown) {
    handleApiError(error, { statusCode: 502, message: ERROR_CONTRIBUTOR_STATS_FAILED })
  }
})
