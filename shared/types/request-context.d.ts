import type { NodeOAuthClient } from '@atproto/oauth-client-node'
import type { CachedFetchFunction } from '#shared/utils/fetch-cache-config'

declare module '@nuxt/schema' {
  interface RequestEventContext {
    cachedFetch?: CachedFetchFunction
    oauthClient?: NodeOAuthClient
    unfurl?: boolean
  }
}
