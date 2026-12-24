import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

const outputDir = join(import.meta.dirname, '../../.vercel/output')

test.describe('content security policy', () => {
  for (const path of [
    '/package/[...]-isr?__isr_route=%2Fpackage%2Fvue',
    '/package/[...]-isr-crawler?__isr_route=%2Fpackage%2Fvue',
    '/leaderboard/likes-isr?__isr_route=%2Fleaderboard%2Flikes',
    '/pds-isr?__isr_route=%2Fpds',
    '/package/vue/v/3.5.0',
    '/compare?packages=vue',
    '/org/nuxt',
  ]) {
    test(`${path} is cached without a nonce`, async ({ request }) => {
      const response = await request.get(path)
      const policy = response.headers()['content-security-policy']

      expect(response.status()).toBe(200)
      expect(policy).toMatch(/script-src 'self' 'sha256-[^;]+;/)
      expect(policy).not.toContain('nonce-')
      expect(await response.text()).not.toContain('nonce=')
    })
  }

  for (const file of ['index.html', '200.html', '_spa.html', 'settings/index.html']) {
    test(`static/${file} has a policy with hashes`, () => {
      const html = readFileSync(join(outputDir, 'static', file), 'utf-8')

      expect(html).toMatch(
        /<meta http-equiv="Content-Security-Policy" content="[^"]*script-src 'self' 'sha256-/,
      )
      expect(html).not.toContain('nonce=')
    })
  }

  test('the edge only sets a policy for prerendered pages', () => {
    const { routes } = JSON.parse(readFileSync(join(outputDir, 'config.json'), 'utf-8')) as {
      routes: Array<{ src?: string; headers?: Record<string, string> }>
    }
    const withPolicy = routes.filter(route => route.headers?.['Content-Security-Policy'])
    const matches = (path: string) => withPolicy.some(route => new RegExp(route.src!).test(path))

    expect(matches('/')).toBe(true)
    expect(matches('/settings')).toBe(true)
    expect(matches('/package/vue')).toBe(false)
    expect(matches('/search')).toBe(false)
    expect(matches('/blog/does-not-exist')).toBe(false)
  })

  test('the fallback of package pages cannot be framed', () => {
    const config = JSON.parse(
      readFileSync(join(outputDir, 'functions/package/[...]-isr.prerender-config.json'), 'utf-8'),
    )
    expect(config.initialHeaders).toEqual({
      'content-security-policy': "frame-ancestors 'none'",
    })
  })
})
