import type { Page } from '@playwright/test'
import { expect, test } from './test-utils.ts'

async function getPolicy(page: Page, url: string) {
  const response = await page.request.get(url)
  const html = await response.text()
  return {
    html,
    headers: response.headers(),
    header: response.headers()['content-security-policy'],
    meta: html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)?.[1],
  }
}

test.describe('security headers', () => {
  test('prerendered pages have a policy with hashes in a meta tag, and security headers', async ({
    page,
  }) => {
    const { html, headers, header, meta } = await getPolicy(page, '/')

    expect(meta).toMatch(/script-src 'self' 'sha256-[^;]+;/)
    expect(meta).not.toMatch(/script-src [^;]*'unsafe-inline'/)
    expect(meta).toContain('https://api.star-history.com')
    expect(meta).toContain('https://cdn.bsky.app')
    expect(meta).toContain('https://public.api.bsky.app')
    expect(html).not.toContain('nonce=')

    expect(header).toBe("frame-ancestors 'none'")
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
  })

  for (const path of ['/package/vue', '/compare?packages=vue', '/package/vue/v/3.5.0']) {
    test(`${path} can be cached, and has a policy with hashes`, async ({ page }) => {
      const { html, header, meta } = await getPolicy(page, path)

      expect(header).toMatch(/script-src 'self' 'sha256-[^;]+;/)
      expect(header).toContain("frame-ancestors 'none'")
      expect(header).not.toContain('nonce-')
      expect(html).not.toContain('nonce=')
      expect(meta).toBeUndefined()
    })
  }

  test('pages that are never cached have a new nonce for each request', async ({ page }) => {
    const nonces = new Set<string | undefined>()
    for (let i = 0; i < 2; i++) {
      const { html, header } = await getPolicy(page, '/search?q=vue')
      const nonce = header?.match(/script-src 'self' 'nonce-([^']+)';/)?.[1]
      expect(header).toContain("frame-ancestors 'none'")
      expect(html).toContain(`nonce="${nonce}"`)
      nonces.add(nonce)
    }
    expect(nonces.size).toBe(2)
  })

  test('API routes carry only the frame-ancestors CSP, not the page policy', async ({ page }) => {
    const { header } = await getPolicy(page, '/api/registry/package-meta/vue')
    expect(header).toBe("frame-ancestors 'none'")
  })

  test('error pages under an API route have the page policy', async ({ page }) => {
    const { header } = await getPolicy(page, '/api/does-not-exist')
    expect(header).toContain("script-src 'self'")
  })

  for (const path of ['/', '/package/vue', '/search?q=vue']) {
    test(`blocks scripts injected into ${path}`, async ({ page, cspViolations }) => {
      const isPage = (url: URL) => url.pathname + url.search === path
      await page.route(isPage, async route => {
        const response = await route.fetch()
        const html = await response.text()
        await route.fulfill({
          response,
          body: html.replace(
            /<body[^>]*>/,
            '$&<script>window.injected = "script"</script><img src="data:," onerror="window.injected = \'handler\'">',
          ),
        })
      })
      await page.goto(path)
      await expect.poll(() => cspViolations.length).toBe(2)

      expect(cspViolations[0]).toContain('Executing inline script violates')
      expect(cspViolations[1]).toContain('Executing inline event handler violates')
      expect(await page.evaluate(() => 'injected' in window)).toBe(false)
    })
  }

  // Navigate key pages and assert no CSP violations are logged.
  // This catches new external resources that weren't added to the CSP.
  const PAGES = [
    '/',
    '/package/nuxt',
    '/search?q=vue',
    '/compare',
    '/blog/alpha-release',
    '/settings',
    '/package-code/vue/v/3.5.0/package.json',
    '/200.html',
  ] as const

  for (const path of PAGES) {
    test(`no CSP violations on ${path}`, async ({ goto, cspViolations }) => {
      await goto(path, { waitUntil: 'hydration' })
      expect(cspViolations).toEqual([])
    })
  }

  test('applies stored settings before hydration', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('npmx-color-mode', 'dark')
      localStorage.setItem('npmx-settings', JSON.stringify({ preferredBackgroundTheme: 'zinc' }))
    })
    await page.route('**/_nuxt/**', route =>
      route.request().resourceType() === 'script' ? route.abort() : route.continue(),
    )
    await page.goto('/settings')

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('html')).toHaveAttribute('data-bg-theme', 'zinc')
  })
})
