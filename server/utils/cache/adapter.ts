import type { CacheAdapter } from '#server/utils/cache/shared'
import { Redis } from '@upstash/redis'
import { useRuntimeConfig } from 'nuxt/server'
import { LocalCacheAdapter } from '#server/utils/cache/local'
import { RedisCacheAdapter } from '#server/utils/cache/redis'

export function getCacheAdapter(prefix: string): CacheAdapter {
  const config = useRuntimeConfig()

  if (!import.meta.dev && config.upstash?.redisRestUrl && config.upstash?.redisRestToken) {
    const redis = new Redis({
      url: config.upstash.redisRestUrl,
      token: config.upstash.redisRestToken,
    })
    return new RedisCacheAdapter(redis, prefix)
  }
  return new LocalCacheAdapter()
}
