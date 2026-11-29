import type { Backlink } from '#shared/utils/constellation'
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
 * Posts that both embed and facet-link the URL are only counted once. Only the
 * first page of each source path is read, so a truncated page caps the count.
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
          const data = (await $fetch<T>(url, options)) as T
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

    return {
      postKeys: data.records.map(postKey),
      hasMore: Boolean(data.cursor),
    }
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
    // Guards against the API returning a short page with a cursor.
    let hasMore = false
    for (const result of results) {
      hasMore ||= result.hasMore
      for (const key of result.postKeys) uniquePosts.add(key)
    }

    const isCapped = hasMore || uniquePosts.size > SOCIAL_MENTIONS_MAX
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
