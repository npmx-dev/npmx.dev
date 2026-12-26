import { createError, defineHandler } from 'nuxt/server'
import { CollectionsUtils } from '#server/utils/atproto/utils/collections'
import { getCollectionRouteParams } from '#server/utils/atproto/utils/request'
import { handleApiError } from '#server/utils/error-handler'
/**
 * GET /api/social/collections/:identifier/:rkey
 *
 * A collection with its items resolved.
 */
export default defineHandler(async event => {
  const { identifier, rkey } = getCollectionRouteParams(event)

  let collection
  try {
    collection = await new CollectionsUtils().getCollection(identifier, rkey)
  } catch (error: unknown) {
    handleApiError(error, { statusCode: 502, message: 'Failed to get collection' })
  }
  if (!collection) {
    throw createError({ status: 404, message: 'Collection not found' })
  }
  return collection
})
