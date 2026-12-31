import { createError, defineHandler, getRouterParam } from 'nuxt/server'
import { ProfileUtils } from '#server/utils/atproto/utils/profile'

export default defineHandler(async event => {
  const identifier = getRouterParam(event, 'identifier')
  if (!identifier) {
    throw createError({
      status: 400,
      message: 'identifier not provided',
    })
  }

  const profileUtil = new ProfileUtils()
  const profile = await profileUtil.getProfile(identifier)
  return profile
})
