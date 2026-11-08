import { eventHandlerWithOAuthSession } from '#server/utils/atproto/oauth'
import { deleteCollection } from '#server/utils/atproto/utils/collection-writes'
import { getCollectionRouteParams } from '#server/utils/atproto/utils/request'
/**
 * DELETE /api/social/collections/:identifier/:rkey
 */
export default eventHandlerWithOAuthSession((event, session) =>
  deleteCollection(session, getCollectionRouteParams(event)),
)
