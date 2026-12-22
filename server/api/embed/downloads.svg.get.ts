/**
 * Embedding of the downloads trends chart (single package via ChartModal, or multiple via compare)
 * A static svg is generated from the endpoint.
 */
import { defineCachedHandler } from 'nitro/cache'
import { getQuery, getRequestURL } from 'nitro/h3'
import { createDownloadsSvgResponse } from '~~/server/utils/embed-downloads-svg'
import { CACHE_MAX_AGE_ONE_HOUR } from '#shared/utils/constants'

export default defineCachedHandler(
  async event => {
    const svg = await createDownloadsSvgResponse(getQuery(event))

    event.res.headers.set('Content-Type', 'image/svg+xml; charset=utf-8')
    event.res.headers.set('Cache-Control', 'public, max-age=3600, s-maxage=86400')
    event.res.headers.set('Access-Control-Allow-Origin', '*')

    return svg
  },
  {
    maxAge: CACHE_MAX_AGE_ONE_HOUR,
    swr: true,
    name: 'embed-package-downloads',
    allowQuery: [
      'packages',
      'package',
      'metric',
      'startDate',
      'start',
      'endDate',
      'end',
      'mode',
      'granularity',
      'locale',
      'accent',
      'yLabel',
      'width',
      'height',
      'weeks',
      'months',
    ],
    getKey: event => {
      const url = getRequestURL(event)
      return url.pathname + url.search
    },
  },
)
