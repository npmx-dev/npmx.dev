import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test-utils'

/**
 * The package page skeleton has to reserve the same header space as the real
 * page, otherwise the header metrics jump when the data lands.
 */

const VIEWPORTS = [375, 1280]

// The real likes button widens as the count grows ("0" against "1.2K"), so the
// placeholder can only be close.
const LIKES_TOLERANCE = 4

async function box(locator: Locator) {
  const rect = await locator.boundingBox()
  if (!rect) throw new Error(`no box for ${locator}`)
  return { width: Math.round(rect.width), height: Math.round(rect.height) }
}

async function headerPadding(header: Locator) {
  return header.evaluate(element => {
    const style = getComputedStyle(element)
    return { top: style.paddingTop, bottom: style.paddingBottom }
  })
}

async function skeletonMetrics(page: Page) {
  const header = page.locator('main header')
  return {
    padding: await headerPadding(header),
    likes: await box(page.getByTestId('skeleton-likes')),
    mentions: await box(page.getByTestId('skeleton-mentions')),
  }
}

async function realMetrics(page: Page) {
  const header = page.locator('main header')
  return {
    padding: await headerPadding(header),
    likes: await box(page.getByTestId('package-metrics').locator('> *').first()),
    mentions: await box(page.getByTestId('social-mentions')),
  }
}

for (const width of VIEWPORTS) {
  test(`skeleton reserves the header metrics space at ${width}`, async ({ page, goto }) => {
    await page.setViewportSize({ width, height: 900 })
    await goto('/', { waitUntil: 'hydration' })
    await page.waitForLoadState('networkidle')

    // Force the package page to fetch on the client, then hold the packument so
    // the skeleton stays on screen long enough to measure.
    await page.route(/\/_payload\.json/, route =>
      route.fulfill({ contentType: 'application/json', body: '[{}]' }),
    )
    await page.route('**/api/registry/packument/**', async route => {
      await new Promise(resolve => setTimeout(resolve, 2000))
      return route.fallback()
    })

    await page.locator('a[href^="/package/"]').first().click()

    await expect(page.getByTestId('skeleton-mentions')).toBeVisible()
    const skeleton = await skeletonMetrics(page)
    expect(skeleton.mentions.width).toBeGreaterThan(0)

    await expect(page.getByTestId('social-mentions')).toBeVisible({ timeout: 30_000 })
    const real = await realMetrics(page)

    expect(skeleton.padding).toEqual(real.padding)
    expect(skeleton.mentions).toEqual(real.mentions)
    expect(skeleton.likes.height).toBe(real.likes.height)
    expect(Math.abs(skeleton.likes.width - real.likes.width)).toBeLessThanOrEqual(LIKES_TOLERANCE)
  })
}
