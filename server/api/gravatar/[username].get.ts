import { defineCachedHandler } from 'nitro/cache'
import { getRouterParam } from 'nitro/h3'
import { createError } from 'nuxt/server'
import * as v from 'valibot'
import { handleApiError } from '#server/utils/error-handler'
import { getGravatarFromUsername } from '#server/utils/gravatar'
import { GravatarQuerySchema } from '#shared/schemas/user'

export default defineCachedHandler(
  async event => {
    const rawUsername = getRouterParam(event, 'username')

    try {
      const { username } = v.parse(GravatarQuerySchema, {
        username: rawUsername,
      })

      const hash = await getGravatarFromUsername(username)

      if (!hash) {
        throw createError({
          statusCode: 404,
          message: ERROR_GRAVATAR_EMAIL_UNAVAILABLE,
        })
      }

      return { hash }
    } catch (error: unknown) {
      handleApiError(error, {
        statusCode: 502,
        message: ERROR_GRAVATAR_FETCH_FAILED,
      })
    }
  },
  {
    maxAge: CACHE_MAX_AGE_ONE_DAY,
    swr: true,
    getKey: event => {
      const username = getRouterParam(event, 'username')?.trim().toLowerCase()
      return `gravatar:v1:${username}`
    },
  },
)
