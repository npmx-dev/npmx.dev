import type { Page } from '@playwright/test'
import { expect, test } from './test-utils.ts'

const PAGES = [
  '/',
  '/about',
  '/settings',
  '/privacy',
  '/compare',
  '/search',
  '/package/nuxt',
  '/search?q=vue',
] as const

// ---------------------------------------------------------------------------
// Test matrix
//
// For each user setting, we test two states across all pages:
//   1. undefined — empty localStorage, the default/fresh-install experience
//   2. a non-default value — verifies hydration still works when the user has
//      changed that setting from its default
// ---------------------------------------------------------------------------

test.describe('Hydration', () => {
  for (const theme of ['dark', 'light'] as const) {
    test(`README uses the ${theme} image before hydration and after reload`, async ({
      page,
      hydrationErrors,
    }) => {
      await page.emulateMedia({ colorScheme: theme === 'dark' ? 'light' : 'dark' })
      await injectLocalStorage(page, { 'npmx-color-mode': theme })
      await page.route(
        'https://cdn.jsdelivr.net/npm/readme-theme-fixture@1.0.0/banner-*.svg',
        route =>
          route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60"/>',
          }),
      )

      const image = page.getByRole('img', { name: 'Theme-aware banner' })
      const imageUrl = `https://cdn.jsdelivr.net/npm/readme-theme-fixture@1.0.0/banner-${theme}.svg`

      for (const reload of [false, true]) {
        const hydration = Promise.withResolvers<void>()
        await page.route('**/_nuxt/**', async route => {
          if (route.request().resourceType() === 'script') await hydration.promise
          await route.continue()
        })

        try {
          if (reload) {
            await page.reload({ waitUntil: 'commit' })
          } else {
            await page.goto('/package/readme-theme-fixture', { waitUntil: 'commit' })
          }
          await expect(image).toBeVisible()
          await expect(image).toHaveJSProperty('currentSrc', imageUrl)
        } finally {
          hydration.resolve()
        }

        await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
        await expect(image).toHaveJSProperty('currentSrc', imageUrl)
        await page.unroute('**/_nuxt/**')
      }

      expect(hydrationErrors).toEqual([])
    })
  }

  test.describe('no user settings (empty localStorage)', () => {
    for (const page of PAGES) {
      test(`${page}`, async ({ goto, hydrationErrors }) => {
        await goto(page, { waitUntil: 'hydration' })

        expect(hydrationErrors).toEqual([])
      })
    }
  })

  // Default: "system" → test explicit "dark"
  test.describe('color mode: dark', () => {
    for (const page of PAGES) {
      test(`${page}`, async ({ page: pw, goto, hydrationErrors }) => {
        await injectLocalStorage(pw, { 'npmx-color-mode': 'dark' })
        await goto(page, { waitUntil: 'hydration' })

        expect(hydrationErrors).toEqual([])
      })
    }
  })

  // Default: null → test "violet"
  test.describe('accent color: violet', () => {
    for (const page of PAGES) {
      test(`${page}`, async ({ page: pw, goto, hydrationErrors }) => {
        await injectLocalStorage(pw, {
          'npmx-settings': JSON.stringify({ accentColorId: 'violet' }),
        })
        await goto(page, { waitUntil: 'hydration' })

        expect(hydrationErrors).toEqual([])
      })
    }
  })

  // Default: null → test "slate"
  test.describe('background theme: slate', () => {
    for (const page of PAGES) {
      test(`${page}`, async ({ page: pw, goto, hydrationErrors }) => {
        await injectLocalStorage(pw, {
          'npmx-settings': JSON.stringify({ preferredBackgroundTheme: 'slate' }),
        })
        await goto(page, { waitUntil: 'hydration' })

        expect(hydrationErrors).toEqual([])
      })
    }
  })

  // Default: null → test "contrast"
  test.describe('foreground theme: contrast', () => {
    for (const page of PAGES) {
      test(`${page}`, async ({ page: pw, goto, hydrationErrors }) => {
        await injectLocalStorage(pw, {
          'npmx-settings': JSON.stringify({ preferredForegroundTheme: 'contrast' }),
        })
        await goto(page, { waitUntil: 'hydration' })

        expect(hydrationErrors).toEqual([])
      })
    }
  })

  // Default: "npm" → test "pnpm"
  test.describe('package manager: pnpm', () => {
    for (const page of PAGES) {
      test(`${page}`, async ({ page: pw, goto, hydrationErrors }) => {
        await injectLocalStorage(pw, {
          'npmx-pm': JSON.stringify('pnpm'),
        })
        await goto(page, { waitUntil: 'hydration' })

        expect(hydrationErrors).toEqual([])
      })
    }
  })

  test('package manager: persisted ni', async ({ page, goto, hydrationErrors }) => {
    await injectLocalStorage(page, {
      'npmx-pm': 'ni',
    })

    await goto('/about', { waitUntil: 'hydration' })

    expect(hydrationErrors).toEqual([])
    await expect(page.locator('html')).toHaveAttribute('data-pm', 'ni')
  })

  test('package manager: ni query parameter', async ({ page, goto, hydrationErrors }) => {
    await goto('/about?pm=ni', { waitUntil: 'hydration' })

    expect(hydrationErrors).toEqual([])
    await expect(page.locator('html')).toHaveAttribute('data-pm', 'ni')
  })

  // Default: "en-US" (LTR) → test "ar-EG" (RTL)
  test.describe('locale: ar-EG (RTL)', () => {
    for (const page of PAGES) {
      test(`${page}`, async ({ page: pw, goto, hydrationErrors }) => {
        await injectLocalStorage(pw, {
          'npmx-settings': JSON.stringify({ selectedLocale: 'ar-EG' }),
        })
        await goto(page, { waitUntil: 'hydration' })

        expect(hydrationErrors).toEqual([])
      })
    }
  })

  // Default: false → test true
  test.describe('relative dates: enabled', () => {
    for (const page of PAGES) {
      test(`${page}`, async ({ page: pw, goto, hydrationErrors }) => {
        await injectLocalStorage(pw, {
          'npmx-settings': JSON.stringify({ relativeDates: true }),
        })
        await goto(page, { waitUntil: 'hydration' })

        expect(hydrationErrors).toEqual([])
      })
    }
  })

  test('user packages page with npm search provider', async ({ page, goto, hydrationErrors }) => {
    await injectLocalStorage(page, {
      'npmx-settings': JSON.stringify({ searchProvider: 'npm' }),
    })

    await goto('/~qwerzl', { waitUntil: 'hydration' })

    expect(hydrationErrors).toEqual([])
  })

  test('package page with all security sources disabled', async ({
    page,
    goto,
    hydrationErrors,
  }) => {
    await injectLocalStorage(page, {
      'npmx-settings': JSON.stringify({ securitySources: { osv: false, socket: false } }),
    })

    await goto('/package/nuxt', { waitUntil: 'hydration' })

    expect(hydrationErrors).toEqual([])
  })
})

async function injectLocalStorage(page: Page, entries: Record<string, string>) {
  await page.addInitScript((e: Record<string, string>) => {
    for (const [key, value] of Object.entries(e)) {
      localStorage.setItem(key, value)
    }
  }, entries)
}
