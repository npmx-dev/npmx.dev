import { createError } from 'nuxt/server'
import { eventHandlerWithOAuthSession } from '#server/utils/atproto/oauth'
import { CollectionsUtils } from '#server/utils/atproto/utils/collections'
import { getCollectionRouteParams } from '#server/utils/atproto/utils/request'
import { handleApiError } from '#server/utils/error-handler'
/**
 * GET /api/social/collections/:identifier/:rkey
 *
 * A collection with its items resolved, plus like and included-in counts.
 */
export default eventHandlerWithOAuthSession(
  async (event, oAuthSession) => {
    const { identifier, rkey } = getCollectionRouteParams(event)

    let collection
    try {
      collection = await new CollectionsUtils().getCollection(
        identifier,
        rkey,
        oAuthSession?.did.toString(),
      )
    } catch (error: unknown) {
      handleApiError(error, { statusCode: 502, message: 'Failed to get collection' })
    }
    if (!collection) {
      throw createError({ status: 404, message: 'Collection not found' })
    }
    return collection
  },
  { optional: true },
)
