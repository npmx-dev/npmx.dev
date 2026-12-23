import { defineCachedHandler } from 'nitro/cache'
import eventHandler, { defaultChangelogCacheOptions } from './[version].get'

export default defineCachedHandler(eventHandler, {
  ...defaultChangelogCacheOptions,
  maxAge: CACHE_MAX_AGE_ONE_HOUR * 2,
})
