import { eventHandlerWithOAuthSession } from '#server/utils/atproto/oauth'
import { updateCollection } from '#server/utils/atproto/utils/collection-writes'
import { getCollectionRouteParams, readValidBody } from '#server/utils/atproto/utils/request'
import { CollectionUpdateBodySchema } from '#shared/schemas/social'

/**
 * PUT /api/social/collections/:identifier/:rkey
 *
 * Replaces a collection owned by the logged-in user. Fails with 409 if it changed since `cid`.
 */
export default eventHandlerWithOAuthSession(async (event, session) =>
  updateCollection(
    session,
    getCollectionRouteParams(event),
    await readValidBody(event, CollectionUpdateBodySchema),
  ),
)
