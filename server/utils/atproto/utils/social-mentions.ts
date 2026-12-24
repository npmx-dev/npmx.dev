import type { CacheAdapter } from '#server/utils/cache/shared'
import type { Backlink } from '#shared/utils/constellation'
import { $fetch } from 'ofetch'
import { getCacheAdapter } from '#server/utils/cache/adapter'
import {
  CACHE_MAX_AGE_ONE_HOUR,
  packageSubjectRef,
  SOCIAL_MENTIONS_MAX,
} from '#shared/utils/constants'

const CACHE_PREFIX = 'atproto-social-mentions:'
const cachePackageTotalKey = (packageName: string) => `${CACHE_PREFIX}${packageName}:total`

const BLUESKY_POST_COLLECTION = 'app.bsky.feed.post'
// getBackLinks expects paths without the leading dot that /links/all returns.
const BLUESKY_LINK_PATHS = [
  'embed.external.uri',
  'facets[].features[app.bsky.richtext.facet#link].uri',
] as const

/** The subset of Constellation that PackageSocialMentionsUtils actually needs. */
export type ConstellationMentions = Pick<Constellation, 'getBackLinks'>

/**
 * Counts unique Bluesky posts that link to an npmx.dev package.
 *
 * Posts that both embed and facet-link the URL are only counted once. One page
 * is read per source path, so the count can fall short when a page is truncated.
 */
export class PackageSocialMentionsUtils {
  private readonly constellation: ConstellationMentions
  private readonly cache: CacheAdapter

  constructor(deps?: { constellation?: ConstellationMentions; cache?: CacheAdapter }) {
    this.constellation =
      deps?.constellation ??
      new Constellation(
        // Passes in a fetch wrapped as CachedFetch because we're already caching here
        async <T = unknown>(
          url: string,
          options: Parameters<typeof $fetch>[1] = {},
          _ttl?: number,
        ): Promise<CachedFetchResult<T>> => {
          const data = (await $fetch<T, NonNullable<typeof options.responseType>>(
            url,
            options,
          )) as T
          return { data, isStale: false, cachedAt: null }
        },
      )
    this.cache = deps?.cache ?? getCacheAdapter('generic')
  }

  private async constellationPostKeys(target: string, recordPath: string) {
    const { data } = await this.constellation.getBackLinks(
      target,
      BLUESKY_POST_COLLECTION,
      recordPath,
      100,
      undefined,
      false,
      [],
      0,
    )

    return data.records.map(postKey)
  }

  async getMentions(packageName: string): Promise<PackageSocialMentionsCount> {
    const cacheKey = cachePackageTotalKey(packageName)
    const cached = await this.cache.get<PackageSocialMentionsCount>(cacheKey)
    if (cached) return cached

    const target = packageSubjectRef(packageName)
    const results = await Promise.all(
      BLUESKY_LINK_PATHS.map(recordPath => this.constellationPostKeys(target, recordPath)),
    )

    const uniquePosts = new Set<string>()
    for (const postKeys of results) {
      for (const key of postKeys) uniquePosts.add(key)
    }

    // A cursor on a short page does not mean there are more than the cap: deleted
    // records still occupy pagination slots, so trust only the posts we saw.
    const isCapped = uniquePosts.size > SOCIAL_MENTIONS_MAX
    const result: PackageSocialMentionsCount = {
      totalMentions: isCapped ? SOCIAL_MENTIONS_MAX : uniquePosts.size,
      isCapped,
    }
    await this.cache.set(cacheKey, result, CACHE_MAX_AGE_ONE_HOUR)
    return result
  }
}

function postKey(record: Backlink): string {
  return `${record.did}:${record.collection}:${record.rkey}`
}
