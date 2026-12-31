import { eventHandlerWithOAuthSession } from '#server/utils/atproto/oauth'
import { changeCollectionItems } from '#server/utils/atproto/utils/collection-writes'
import { getCollectionRouteParams, readValidBody } from '#server/utils/atproto/utils/request'
import { CollectionItemsChangeSchema } from '#shared/schemas/social'

/**
 * POST /api/social/collections/:identifier/:rkey/items
 *
 * Adds and removes items in a collection owned by the logged-in user.
 */
export default eventHandlerWithOAuthSession(async (event, session) =>
  changeCollectionItems(
    session,
    getCollectionRouteParams(event),
    await readValidBody(event, CollectionItemsChangeSchema),
  ),
)
