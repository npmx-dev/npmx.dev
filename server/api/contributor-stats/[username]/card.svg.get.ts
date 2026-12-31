import { getRouterParam } from 'nitro/h3'
import { createError, defineHandler } from 'nuxt/server'
import * as v from 'valibot'
import { createContributorCard, fetchAvatarDataUri } from '#server/utils/contributor-card'
import { getContributorStats } from '#server/utils/contributor-stats'
import { handleApiError } from '#server/utils/error-handler'
import { ContributorParamsSchema } from '#shared/schemas/user'
import {
  ERROR_CONTRIBUTOR_NOT_FOUND,
  ERROR_CONTRIBUTOR_STATS_FAILED,
} from '#shared/utils/constants'
import { getContributorProfile } from '#shared/utils/contributor-stats'

export default defineHandler(async event => {
  try {
    const { username } = v.parse(ContributorParamsSchema, {
      username: getRouterParam(event, 'username'),
    })
    const { overview } = await getContributorStats(event)
    const profile = getContributorProfile(overview, username)
    if (!profile) throw createError({ status: 404, message: ERROR_CONTRIBUTOR_NOT_FOUND })

    const avatar = await fetchAvatarDataUri(profile.contributor.id)

    event.res.headers.set('Content-Type', 'image/svg+xml; charset=utf-8')
    event.res.headers.set('Cache-Control', 'public, max-age=3600, s-maxage=86400')
    event.res.headers.set('Access-Control-Allow-Origin', '*')

    return createContributorCard(overview, profile, avatar)
  } catch (error: unknown) {
    handleApiError(error, { statusCode: 502, message: ERROR_CONTRIBUTOR_STATS_FAILED })
  }
})
