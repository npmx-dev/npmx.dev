import { eventHandlerWithOAuthSession } from '#server/utils/atproto/oauth'
import { createCollection } from '#server/utils/atproto/utils/collection-writes'
import { readValidBody } from '#server/utils/atproto/utils/request'
import { CollectionBodySchema } from '#shared/schemas/social'

/**
 * POST /api/social/collections
 *
 * Creates a collection in the logged-in user's repo.
 */
export default eventHandlerWithOAuthSession(async (event, session) =>
  createCollection(session, await readValidBody(event, CollectionBodySchema)),
)
