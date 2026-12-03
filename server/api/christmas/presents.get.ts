import { CACHE_MAX_AGE_FIVE_MINUTES } from '#shared/utils/constants'

export default defineCachedEventHandler(
  async () => ({ presents: await fetchChristmasPresents() }),
  {
    maxAge: CACHE_MAX_AGE_FIVE_MINUTES,
    swr: true,
    name: 'christmas-presents',
    getKey: () => 'presents',
  },
)
