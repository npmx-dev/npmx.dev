import { expect, test } from '@playwright/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const OG_IMAGE_META_RE = /<meta property="og:image" content="([^"]+)"/

const VARIANTS = [
  { component: 'Page.takumi', path: '/search?q=vue' },
  { component: 'Compare.takumi', path: '/compare?packages=vue,react' },
  { component: 'Package.takumi', path: '/package/vue', variant: 'download-chart' },
  { component: 'UserProfile.takumi', path: '/~qwerzl' },
]

function pngSize(image: Buffer) {
  expect(image.subarray(0, 8)).toEqual(PNG_SIGNATURE)
  return { width: image.readUInt32BE(16), height: image.readUInt32BE(20) }
}

test.describe('runtime OG images', () => {
  for (const { component, path, variant } of VARIANTS) {
    test(`renders ${component} for ${path}`, async ({ request }) => {
      const page = await request.get(path)
      expect(page.status()).toBe(200)

      const url = (await page.text()).match(OG_IMAGE_META_RE)?.[1]?.replaceAll('&amp;', '&')
      expect(url).toBeDefined()
      const { pathname, search } = new URL(url!)
      expect(pathname).toMatch(/^\/_og\/d\//)
      expect(decodeURIComponent(pathname)).toContain(`c_${component}`)
      if (variant) {
        expect(decodeURIComponent(pathname)).toContain(`variant_${variant}`)
      }

      const response = await request.get(pathname + search)
      expect(response.status()).toBe(200)
      expect(response.headers()['content-type']).toBe('image/png')
      expect(response.headers()['x-og-image-fallback']).toBeUndefined()
      expect(pngSize(await response.body())).toEqual({ width: 1200, height: 600 })
    })
  }

  test('serves a cacheable fallback image when rendering fails', async ({ request }) => {
    const response = await request.get('/_og/d/c_Missing.takumi.png')
    expect(response.status()).toBe(200)
    expect(response.headers()).toMatchObject({
      'content-type': 'image/png',
      'cache-control': 'public, max-age=300, s-maxage=300',
      'cdn-cache-control': 'max-age=300',
      'x-og-image-fallback': '500',
    })
    expect(pngSize(await response.body())).toEqual({ width: 1200, height: 600 })
  })
})
