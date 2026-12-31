import { expect, test } from './test-utils.ts'

test.describe('cache control', () => {
  for (const path of [
    '/org/nuxt',
    '/package-stats/nuxt/v/4.3.1',
    '/package-timeline/nuxt/v/4.3.1',
    '/compare?packages=nuxt,vue',
    '/package/nuxt/v/4.3.1',
    '/package/@nuxt/kit/v/4.3.0',
  ]) {
    test(`caches ${path} at the CDN`, async ({ page }) => {
      const response = await page.request.get(path)

      expect(response.status()).toBe(200)
      expect(response.headers()['cache-control']).toMatch(/\bs-maxage=\d+/)
    })
  }

  test('caches an exact version page for a day', async ({ page }) => {
    const response = await page.request.get('/package/nuxt/v/4.3.1')

    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toBe(
      'public, s-maxage=86400, stale-while-revalidate=604800',
    )
  })

  test('gives a dist-tag page the short TTL instead of the day-long one', async ({ page }) => {
    const response = await page.request.get('/package/nuxt/v/latest')

    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toBe(
      'public, s-maxage=300, stale-while-revalidate=86400',
    )
  })

  for (const path of [
    '/org/this-org-does-not-exist',
    '/package/this-package-does-not-exist/v/1.0.0',
    '/package/nuxt/v/4.3.1/_payload.json',
    '/package/@nuxt/kit/v/4.3.0/_payload.json',
  ]) {
    test(`does not cache the ${path} error at the CDN`, async ({ page }) => {
      const response = await page.request.get(path)

      expect(response.status()).toBe(404)
      expect(response.headers()['cache-control']).not.toMatch(/\bs-maxage=/)
    })
  }

  const file = '/api/registry/file/empathic/v/2.0.0/package.json'

  test(`caches ${file} at the CDN for a year`, async ({ page }) => {
    const response = await page.request.get(file)

    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toBe(
      'public, max-age=0, s-maxage=31536000, stale-while-revalidate=31536000',
    )
    expect((await response.json()).content).toContain('"name": "empathic"')
  })

  test(`serves ${file} identically whatever the query string`, async ({ page }) => {
    const clean = await page.request.get(file)
    const tagged = await page.request.get(`${file}?utm_source=npmx&cachebust=1`)

    expect(tagged.status()).toBe(clean.status())
    expect(tagged.headers()['cache-control']).toBe(clean.headers()['cache-control'])
    expect(tagged.headers()['set-cookie']).toBeUndefined()
    expect(tagged.headers()['vary']).toBeUndefined()
    expect(await tagged.text()).toBe(await clean.text())
  })

  for (const version of ['latest', '2', '2.0']) {
    test(`gives ${version} the short TTL instead of the immutable one`, async ({ page }) => {
      const response = await page.request.get(
        `/api/registry/file/empathic/v/${version}/package.json`,
      )

      expect(response.status()).toBe(200)
      expect(response.headers()['cache-control']).toBe('public, max-age=0, s-maxage=300')
    })
  }

  for (const version of ['2.0.0', 'latest']) {
    test(`does not cache a missing file in ${version} at the CDN`, async ({ page }) => {
      const response = await page.request.get(`/api/registry/file/empathic/v/${version}/missing.js`)

      expect(response.status()).toBe(404)
      expect(response.headers()['cache-control']).not.toMatch(/\bs-maxage=/)
    })
  }

  const files = '/api/registry/files/empathic/v/2.0.0'

  test(`caches ${files} at the CDN for a year`, async ({ page }) => {
    const response = await page.request.get(files)

    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toBe(
      'public, max-age=0, s-maxage=31536000, stale-while-revalidate=31536000',
    )
    expect(response.headers()['set-cookie']).toBeUndefined()
    expect(response.headers()['vary']).toBeUndefined()
  })

  for (const version of ['latest', '2', '2.0']) {
    test(`gives file tree ${version} the short TTL instead of the immutable one`, async ({
      page,
    }) => {
      const response = await page.request.get(`/api/registry/files/empathic/v/${version}`)

      expect(response.status()).toBe(200)
      expect(response.headers()['cache-control']).toBe('public, max-age=0, s-maxage=300')
    })
  }

  for (const version of ['2.0.0', 'latest']) {
    test(`does not cache a missing directory in ${version} at the CDN`, async ({ page }) => {
      const response = await page.request.get(
        `/api/registry/files/empathic/v/${version}?dir=does/not/exist`,
      )

      expect(response.status()).toBe(404)
      expect(response.headers()['cache-control']).not.toMatch(/\bs-maxage=/)
    })
  }
})
