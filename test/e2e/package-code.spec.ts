import { expect, test } from './test-utils.ts'

test.describe('Package Code Viewer', () => {
  test('/package-code/empathic/v/2.0.0 loads correctly', async ({ page, goto }) => {
    await goto('/package-code/empathic/v/2.0.0', { waitUntil: 'domcontentloaded' })

    // Verify page heading or package name container
    await expect(page.locator('h1')).toContainText('empathic')

    // Verify the specific version is rendered
    await expect(
      page.locator('[data-testid="version-selector-button"]').locator('text=2.0.0'),
    ).toBeVisible()

    const codePage = page.locator('#code-page-container')

    await expect(
      codePage.locator('aside').getByRole('link', { name: 'package.json', exact: true }),
    ).toBeVisible()

    const directoryListing = codePage.getByRole('table')
    await expect(directoryListing).toBeVisible()

    await expect(
      directoryListing.locator('a[href="/package-code/empathic/v/2.0.0/package.json"]'),
    ).toBeVisible()
  })

  test('lazy-loads directory slices when expanding folders in the sidebar', async ({
    page,
    goto,
  }) => {
    const requestedUrls: string[] = []

    await page.route('**/api/registry/files/empathic/v/2.0.0*', async route => {
      const url = new URL(route.request().url())
      requestedUrls.push(url.pathname + url.search)

      if (url.searchParams.get('dir') === 'lib') {
        await route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({
            package: 'empathic',
            version: '2.0.0',
            tree: [{ name: 'nested.mjs', type: 'file', size: 128 }],
          }),
        })
        return
      }

      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          package: 'empathic',
          version: '2.0.0',
          tree: [
            { name: 'lib', type: 'directory', size: 128 },
            { name: 'package.json', type: 'file', size: 512 },
          ],
        }),
      })
    })

    await goto('/package-code/empathic/v/2.0.0', { waitUntil: 'domcontentloaded' })

    const sidebar = page.locator('#code-page-container aside')
    const libButton = sidebar.getByRole('button', { name: 'lib', exact: true })
    await expect(libButton).toBeVisible()
    await expect(sidebar.getByRole('link', { name: 'nested.mjs' })).toHaveCount(0)

    await libButton.click()

    await expect(sidebar.getByRole('link', { name: 'nested.mjs', exact: true })).toBeVisible()
    expect(requestedUrls).toEqual([
      '/api/registry/files/empathic/v/2.0.0',
      '/api/registry/files/empathic/v/2.0.0?dir=lib',
    ])
  })

  test('collapses a folder when lazy loading fails and retries on the next click', async ({
    page,
    goto,
  }) => {
    let attempts = 0

    await page.route('**/api/registry/files/empathic/v/2.0.0*', async route => {
      const url = new URL(route.request().url())

      if (url.searchParams.get('dir') === 'lib') {
        attempts++
        if (attempts === 1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ statusCode: 404, message: 'Directory unavailable' }),
          })
          return
        }

        await route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({
            package: 'empathic',
            version: '2.0.0',
            tree: [{ name: 'retried.mjs', type: 'file', size: 12 }],
          }),
        })
        return
      }

      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          package: 'empathic',
          version: '2.0.0',
          tree: [{ name: 'lib', type: 'directory', size: 12 }],
        }),
      })
    })

    await goto('/package-code/empathic/v/2.0.0', { waitUntil: 'domcontentloaded' })

    const sidebar = page.locator('#code-page-container aside')
    const libButton = sidebar.getByRole('button', { name: 'lib', exact: true })
    await expect(libButton).toBeVisible()

    await libButton.click()
    await expect.poll(() => attempts).toBe(1)
    await expect(libButton).not.toHaveAttribute('aria-busy', 'true')
    await expect(sidebar.getByRole('link', { name: 'retried.mjs' })).toHaveCount(0)

    await libButton.click()
    await expect(sidebar.getByRole('link', { name: 'retried.mjs', exact: true })).toBeVisible()
    expect(attempts).toBe(2)
    await expect(libButton).not.toHaveAttribute('aria-busy', 'true')
  })

  for (const path of [
    '/package-code/empathic/v/2.0.0/package.json',
    '/package/code/empathic/v/2.0.0/package.json',
  ]) {
    test(`${path} is a client-only shell that is not indexed`, async ({ page }) => {
      const response = await page.request.get(path)

      expect(response.headers()['x-robots-tag']).toBe('noindex')
      expect(await response.text()).toContain('data-ssr="false"')
    })

    test(`${path} renders meta tags for link preview bots`, async ({ page }) => {
      const response = await page.request.get(path, {
        headers: { 'user-agent': 'Slackbot-LinkExpanding 1.0' },
      })
      const html = await response.text()

      expect(response.headers()['x-robots-tag']).toBe('noindex')
      expect(html).toContain('<title>package.json - empathic@2.0.0 - npmx</title>')
      expect(html).toMatch(/<meta property="og:image" content="[^"]+\/_og\//)
      expect(html).not.toContain('__NUXT_DATA__')
      expect(html).not.toContain('code-page-container')
      expect(html).not.toContain('<footer')
    })
  }
})
