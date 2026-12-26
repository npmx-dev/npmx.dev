import { expect, test } from './test-utils.ts'

function toLocalUrl(baseURL: string | undefined, path: string): string {
  if (!baseURL) return path
  return baseURL.endsWith('/') ? `${baseURL}${path.slice(1)}` : `${baseURL}${path}`
}

async function fetchVulnerabilities(
  page: { request: { get: (url: string) => Promise<any> } },
  url: string,
) {
  const response = await page.request.get(url)
  const body = await response.json()
  return { response, body }
}

test.describe('vulnerabilities API', () => {
  test('unscoped package vulnerabilities analysis', async ({ page, baseURL }) => {
    const url = toLocalUrl(baseURL, '/api/registry/vulnerabilities/vue')
    const { response, body } = await fetchVulnerabilities(page, url)

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('application/json')
    expect(body).toHaveProperty('package', 'vue')
    expect(body).toHaveProperty('version')
    expect(body).toHaveProperty('totalCounts')
    expect(body).toHaveProperty('sourceStatus.osv')
  })

  test('scoped package vulnerabilities with URL encoding', async ({ page, baseURL }) => {
    const url = toLocalUrl(baseURL, '/api/registry/vulnerabilities/@nuxt%2Fkit')
    const { response, body } = await fetchVulnerabilities(page, url)

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('application/json')
    expect(body).toHaveProperty('package', '@nuxt/kit')
    expect(body).toHaveProperty('version')
  })

  test('scoped package with explicit version and URL encoding', async ({ page, baseURL }) => {
    const url = toLocalUrl(baseURL, '/api/registry/vulnerabilities/@nuxt%2Fkit/v/3.20.0')
    const { response, body } = await fetchVulnerabilities(page, url)

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('application/json')
    expect(body).toHaveProperty('package', '@nuxt/kit')
    expect(body).toHaveProperty('version', '3.20.0')
  })

  test('scoped package without URL encoding (for comparison)', async ({ page, baseURL }) => {
    const url = toLocalUrl(baseURL, '/api/registry/vulnerabilities/@nuxt/kit')
    const { response, body } = await fetchVulnerabilities(page, url)

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('application/json')
    expect(body).toHaveProperty('package', '@nuxt/kit')
    expect(body).toHaveProperty('version')
  })

  test('scoped package with different scope', async ({ page, baseURL }) => {
    const url = toLocalUrl(baseURL, '/api/registry/vulnerabilities/@types%2Fnode')
    const { response, body } = await fetchVulnerabilities(page, url)

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('application/json')
    expect(body).toHaveProperty('package', '@types/node')
    expect(body).toHaveProperty('version')
  })

  test('package not found returns appropriate error', async ({ page, baseURL }) => {
    const url = toLocalUrl(
      baseURL,
      '/api/registry/vulnerabilities/this-package-definitely-does-not-exist-12345',
    )
    const response = await page.request.get(url)

    expect(response.status()).toBe(404) // Package not found returns 404
  })

  // The fixture layer (modules/runtime/server/cache.ts) fabricates one OSV
  // finding for is-odd; every other package has none, so this is the only
  // e2e coverage of a non-empty vulnerability result
  test('returns the fixture finding for the security fixture package', async ({
    page,
    baseURL,
  }) => {
    const url = toLocalUrl(baseURL, '/api/registry/vulnerabilities/is-odd')
    const { response, body } = await fetchVulnerabilities(page, url)

    expect(response.status()).toBe(200)
    expect(body.failedQueries).toBe(0)
    expect(body.totalCounts.total).toBe(1)

    const fixturePkg = body.vulnerablePackages.find(
      (pkg: { name: string }) => pkg.name === 'is-odd',
    )
    expect(fixturePkg).toBeDefined()
    expect(fixturePkg.vulnerabilities).toEqual([
      expect.objectContaining({
        id: 'GHSA-npmx-test-0001',
        aliases: ['CVE-2024-00001'],
        severity: 'high',
        fixedIn: '99.0.0',
      }),
    ])
  })
})

test.describe('vulnerabilities on the package page', () => {
  test('shows the fixture finding in the stats and the tree banner', async ({ page, goto }) => {
    await goto('/package/is-odd', { waitUntil: 'hydration' })

    await expect(page.locator('h1').filter({ hasText: 'is-odd' })).toBeVisible()

    const vulnsStat = page.locator('dt', { hasText: /^\s*Vulns\s*$/ }).locator('xpath=..')
    await expect(vulnsStat.locator('dd')).toHaveText('1')

    await expect(
      page.getByRole('alert').filter({ hasText: /\b1 vulnerability in 1\/\d+ packages/ }),
    ).toBeVisible()
  })
})

test.describe('vulnerabilities badge', () => {
  test('counts the fixture finding for the security fixture package', async ({ page, baseURL }) => {
    const url = toLocalUrl(baseURL, '/api/registry/badge/vulnerabilities/is-odd')
    const response = await page.request.get(url)
    const body = await response.text()

    expect(response.status()).toBe(200)
    expect(body).toContain('aria-label="vulns: 1"')
  })
})
