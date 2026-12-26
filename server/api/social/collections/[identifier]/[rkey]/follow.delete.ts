import { eventHandlerWithOAuthSession } from '#server/utils/atproto/oauth'
import { setReaction } from '#server/utils/atproto/utils/collection-writes'
import { getCollectionRouteParams } from '#server/utils/atproto/utils/request'
/**
 * DELETE /api/social/collections/:identifier/:rkey/follow
 */
export default eventHandlerWithOAuthSession((event, session) =>
  setReaction(session, getCollectionRouteParams(event), 'follow', false),
)
