import type { H3Event } from 'nitro/h3'
import { definePlugin } from 'nitro'
import { getNodeOAuthClient } from '#server/utils/atproto/oauth'

/**
 * Creates a long living instance of the NodeOAuthClient.
 */
export default definePlugin(async nitroApp => {
  const oauthClient = await getNodeOAuthClient()

  // Attach to event context for access in composables via useRequestEvent()
  nitroApp.hooks.hook('request', event => {
    ;(event as H3Event).context.oauthClient = oauthClient
  })
})
