import type { HTTPEvent } from 'nitro/h3'
import { describe, expect, it } from 'vite-plus/test'

const { DYNAMIC_OG_CACHE_CONTROL, normalizeOgImageResponseHeaders } =
  await import('../../../../server/plugins/og-image-headers')

function createMockEvent(path: string, statusCode: number, headers: Record<string, string> = {}) {
  const res = new Response(null, { status: statusCode, headers })
  const event = { req: new Request(`http://localhost${path}`) } as HTTPEvent
  return { event, res }
}

describe('normalizeOgImageResponseHeaders', () => {
  it('removes Vary and adds stale-while-revalidate on 200 image responses under /_og/d/', () => {
    const { event, res } = createMockEvent('/_og/d/c_Package.takumi,name_vue,s_abc.png', 200, {
      'content-type': 'image/png',
      'vary': 'accept-encoding, host',
      'cache-control': 'public, max-age=86400, s-maxage=86400, immutable',
    })

    normalizeOgImageResponseHeaders(res, event)

    expect(res.headers.get('vary')).toBeNull()
    expect(res.headers.get('cache-control')).toBe(DYNAMIC_OG_CACHE_CONTROL)
  })

  it('leaves non-200 responses untouched', () => {
    const { event, res } = createMockEvent('/_og/d/invalid.png', 404, {
      'content-type': 'image/png',
      'vary': 'accept-encoding',
      'cache-control': 'public, max-age=300, s-maxage=300',
    })

    normalizeOgImageResponseHeaders(res, event)

    expect(res.headers.get('vary')).toBe('accept-encoding')
    expect(res.headers.get('cache-control')).toBe('public, max-age=300, s-maxage=300')
  })

  it('leaves non-image and non-/_og/d responses untouched', () => {
    const nonImage = createMockEvent('/_og/d/c_Splash.takumi.html', 200, {
      'content-type': 'text/html',
      'vary': 'accept-encoding',
      'cache-control': 'no-cache',
    })
    normalizeOgImageResponseHeaders(nonImage.res, nonImage.event)
    expect(nonImage.res.headers.get('vary')).toBe('accept-encoding')

    const otherPath = createMockEvent('/api/registry/image-proxy', 200, {
      'content-type': 'image/png',
      'vary': 'accept-encoding',
      'cache-control': 'public, max-age=3600',
    })
    normalizeOgImageResponseHeaders(otherPath.res, otherPath.event)
    expect(otherPath.res.headers.get('vary')).toBe('accept-encoding')
    expect(otherPath.res.headers.get('cache-control')).toBe('public, max-age=3600')
  })
})
