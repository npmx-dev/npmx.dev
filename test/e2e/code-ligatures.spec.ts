import { expect, test } from './test-utils.ts'

const cases = [
  { name: 'enabled', storedValue: true, expectedCss: 'normal' },
  { name: 'disabled', storedValue: false, expectedCss: 'none' },
  { name: 'unset', storedValue: null, expectedCss: 'none' },
] as const

test.describe('Code ligatures on the SPA fallback', () => {
  for (const { name, storedValue, expectedCss } of cases) {
    test(`applies the ${name} preference after client startup`, async ({ page }) => {
      await page.addInitScript((value: boolean | null) => {
        if (value === null) {
          localStorage.removeItem('npmx-settings')
        } else {
          localStorage.setItem('npmx-settings', JSON.stringify({ codeLigatures: value }))
        }
      }, storedValue)

      let servedFallback = false

      await page.route('**/package/nuxt', async route => {
        const url = new URL('/200.html', route.request().url()).href
        const response = await route.fetch({ url })

        expect(response.ok()).toBe(true)
        servedFallback = true
        await route.fulfill({ response })
      })

      await page.goto('/package/nuxt')
      expect(servedFallback).toBe(true)

      // This element is rendered by the client on the fallback page.
      const code = page
        .locator('[data-testid="create-command"]')
        .first()
        .locator('code[data-pm-additional-cmd]')

      await expect(code).toBeVisible()

      const root = page.locator('html')

      if (storedValue === true) {
        await expect(root).toHaveAttribute('data-code-ligatures', 'true')
      } else {
        await expect(root).not.toHaveAttribute('data-code-ligatures', /.*/)
      }

      await expect(code).toHaveCSS('font-variant-ligatures', expectedCss)
    })
  }
})
