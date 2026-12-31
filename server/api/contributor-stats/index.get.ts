import type { ContributorsOverview } from '#shared/types/contributors'
import { defineHandler } from 'nuxt/server'
import { getContributorStats } from '#server/utils/contributor-stats'
import { handleApiError } from '#server/utils/error-handler'
import { ERROR_CONTRIBUTOR_STATS_FAILED } from '#shared/utils/constants'

export default defineHandler(async (event): Promise<ContributorsOverview> => {
  try {
    const { overview } = await getContributorStats(event)
    return overview
  } catch (error: unknown) {
    handleApiError(error, { statusCode: 502, message: ERROR_CONTRIBUTOR_STATS_FAILED })
  }
})
