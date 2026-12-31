import { defineHandler, getRouterParam } from 'nuxt/server'
import { CollectionsUtils } from '#server/utils/atproto/utils/collections'
import { getPaginationQuery } from '#server/utils/atproto/utils/request'
import { handleApiError } from '#server/utils/error-handler'
/**
 * GET /api/social/collections/:identifier
 *
 * Lists a user's collections, newest first, straight from their PDS.
 */
export default defineHandler(async event => {
  const identifier = getRouterParam(event, 'identifier')!
  const { cursor, limit } = getPaginationQuery(event)

  try {
    return await new CollectionsUtils().listUserCollections(identifier, limit, cursor)
  } catch (error: unknown) {
    handleApiError(error, { statusCode: 502, message: 'Failed to list collections' })
  }
})
