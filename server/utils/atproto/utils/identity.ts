import type { CacheAdapter } from '#server/utils/cache/shared'
import { Client, isAtIdentifierString } from '@atproto/lex'
import { createError } from 'nuxt/server'
import { getCacheAdapter } from '#server/utils/cache/adapter'
import * as blue from '#shared/types/lexicons/blue'
import { CACHE_MAX_AGE_ONE_HOUR, SLINGSHOT_HOST } from '#shared/utils/constants'

const HEADERS = { 'User-Agent': 'npmx' }

// Aggressive cache on identity since that doesn't change a ton
const CACHE_MAX_AGE_IDENTITY = CACHE_MAX_AGE_ONE_HOUR * 6

const RESOLVE_TIMEOUT_MS = 5_000

const CACHE_KEY_IDENTITY = (identity: string) => `identity:${identity}`

export class IdentityUtils {
  private readonly cache: CacheAdapter
  private readonly slingShotClient: Client
  constructor() {
    this.cache = getCacheAdapter('generic')
    this.slingShotClient = new Client(`https://${SLINGSHOT_HOST}`, {
      headers: HEADERS,
    })
  }

  /**
   * Gets the user's mini doc from slingshot
   * @param identifier - A users did or handle
   * @returns
   */
  async getMiniDoc(
    identifier: string,
  ): Promise<blue.microcosm.identity.resolveMiniDoc.$OutputBody> {
    if (!isAtIdentifierString(identifier)) {
      throw createError({ status: 400, message: 'Invalid AT Protocol identifier' })
    }
    const cacheKey = CACHE_KEY_IDENTITY(identifier)
    const cached =
      await this.cache.get<blue.microcosm.identity.resolveMiniDoc.$OutputBody>(cacheKey)
    if (cached) {
      return cached
    }
    const result = await this.slingShotClient
      .call(
        blue.microcosm.identity.resolveMiniDoc,
        { identifier },
        { signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS) },
      )
      .catch(error => {
        // How Slingshot answers for a handle or DID that doesn't resolve
        if (error?.error === 'InvalidRequest') {
          throw createError({ status: 404, message: 'Account not found' })
        }
        throw error
      })
    await this.cache.set(cacheKey, result, CACHE_MAX_AGE_IDENTITY)
    return result
  }
}
