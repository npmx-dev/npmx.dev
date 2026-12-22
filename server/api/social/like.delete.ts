import { Client } from '@atproto/lex'
import { createError, readBody } from 'nuxt/server'
import * as v from 'valibot'
import { eventHandlerWithOAuthSession, throwOnMissingOAuthScope } from '#server/utils/atproto/oauth'
import { PackageLikesUtils } from '#server/utils/atproto/utils/likes'
import { PackageLikeBodySchema } from '#shared/schemas/social'
import * as dev from '#shared/types/lexicons/dev'

export default eventHandlerWithOAuthSession(async (event, oAuthSession) => {
  const loggedInUsersDid = oAuthSession?.did.toString()

  if (!oAuthSession || !loggedInUsersDid) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  //Checks if the user has a scope to like packages
  await throwOnMissingOAuthScope(oAuthSession, LIKES_SCOPE)

  const body = v.parse(PackageLikeBodySchema, await readBody(event))

  const likesUtil = new PackageLikesUtils()

  const getTheUsersLikedRecord = await likesUtil.getTheUsersLikedRecord(
    body.packageName,
    loggedInUsersDid,
  )

  if (getTheUsersLikedRecord) {
    const client = new Client(oAuthSession)

    await client.delete(dev.npmx.feed.like, {
      rkey: getTheUsersLikedRecord.rkey,
    })
    const result = await likesUtil.unlikeAPackageAndReturnLikes(body.packageName, loggedInUsersDid)
    return result
  } else {
    // Always unlike in the cache if this endpoint is called. May be a mismatch
    await likesUtil.setUnlikeInCache(body.packageName, loggedInUsersDid)
  }

  console.warn(
    `User ${loggedInUsersDid} tried to unlike a package ${body.packageName} but it was not liked by them.`,
  )

  return await likesUtil.getLikes(body.packageName, loggedInUsersDid)
})
