import process from 'node:process'
import { defineNuxtModule, useRuntimeConfig } from 'nuxt/kit'
import { provider } from 'std-env'

// Storage key for fetch cache - must match shared/utils/fetch-cache-config.ts
const FETCH_CACHE_STORAGE_BASE = 'fetch-cache'

const MB = 1024 * 1024

export default defineNuxtModule({
  meta: {
    name: 'vercel-cache',
  },
  setup(_, nuxt) {
    if (provider !== 'vercel') {
      return
    }

    const config = useRuntimeConfig()

    nuxt.hook('nitro:config', nitroConfig => {
      nitroConfig.kv = nitroConfig.kv || {}

      const upstash = {
        driver: 'upstash' as const,
        url: config.upstash.redisRestUrl,
        token: config.upstash.redisRestToken,
      }

      if (process.env.RUNTIME_CACHE) {
        // Main cache storage (for defineCachedFunction, etc.)
        nitroConfig.kv.cache = {
          ...nitroConfig.kv.cache,
          driver: 'vercel-runtime-cache',
        }

        // Fetch cache storage (for SWR fetch caching)
        nitroConfig.kv[FETCH_CACHE_STORAGE_BASE] = {
          ...nitroConfig.kv[FETCH_CACHE_STORAGE_BASE],
          driver: 'vercel-runtime-cache',
        }
      } else {
        // function filesystems are read-only
        nitroConfig.kv[FETCH_CACHE_STORAGE_BASE] = {
          driver: 'lru-cache',
          max: 5_000,
          maxSize: 32 * MB,
        }
      }

      // Reading the stats takes many GitHub requests, so all function instances share one copy.
      nitroConfig.kv['contributor-stats'] = { driver: 'vercel-runtime-cache' }

      const env = process.env.VERCEL_ENV
      nitroConfig.kv.atproto = env === 'production' ? upstash : { driver: 'vercel-runtime-cache' }
    })
  },
})
