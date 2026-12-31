import type { HTTPEvent } from 'nitro/h3'
import { definePlugin } from 'nitro'

export const DYNAMIC_OG_CACHE_CONTROL =
  'public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400'

export function normalizeOgImageResponseHeaders(res: Response, event: HTTPEvent): void {
  const pathname = new URL(event.req.url).pathname
  if (!pathname.startsWith('/_og/d/')) return
  if (res.status !== 200) return

  const contentType = res.headers.get('content-type')
  if (!contentType?.startsWith('image/')) return
  if (res.headers.has('x-og-image-fallback')) return

  // Image responses are already compressed. Vary: accept-encoding, host
  // fragments CDN cache entries across crawlers with different Accept-Encoding headers.
  res.headers.delete('vary')
  res.headers.set('cache-control', DYNAMIC_OG_CACHE_CONTROL)
}

export default definePlugin(nitroApp => {
  if (import.meta.dev || import.meta.prerender) return

  nitroApp.hooks.hook('response', (res, event) => {
    normalizeOgImageResponseHeaders(res, event)
  })
})
