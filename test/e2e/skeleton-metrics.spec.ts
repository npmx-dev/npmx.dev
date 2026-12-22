import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test-utils.ts'

/**
 * The package page skeleton has to reserve the same header space as the real
 * page, otherwise the header metrics jump when the data lands. Positions are
 * compared as well as sizes, because the metrics row is right aligned: an extra
 * or missing placeholder moves everything to its left.
 */

const VIEWPORTS = [375, 1280]

// The real likes button widens as the count grows ("0" against "1.2K"), so the
// placeholder can only be close.
const LIKES_TOLERANCE = 4

async function box(locator: Locator) {
  const rect = await locator.boundingBox()
  if (!rect) throw new Error(`no box for ${locator}`)
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  }
}

async function verticalBudget(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector<HTMLElement>('main header')
    const subheader = header?.nextElementSibling as HTMLElement | null
    if (!header || !subheader) return null
    const h = header.getBoundingClientRect()
    const s = subheader.getBoundingClientRect()
    return {
      header: Math.round(h.height),
      subheader: Math.round(s.height),
      contentTop: Math.round(s.top + s.height),
    }
  })
}

async function headerPadding(header: Locator) {
  return header.evaluate(element => {
    const style = getComputedStyle(element)
    return { top: style.paddingTop, bottom: style.paddingBottom }
  })
}

async function skeletonMetrics(page: Page) {
  return {
    padding: await headerPadding(page.locator('main header')),
    vertical: await verticalBudget(page),
    likes: await box(page.getByTestId('skeleton-likes')),
    mentions: await box(page.getByTestId('skeleton-mentions')),
  }
}

async function realMetrics(page: Page) {
  return {
    padding: await headerPadding(page.locator('main header')),
    vertical: await verticalBudget(page),
    likes: await box(page.getByTestId('package-metrics').locator('> *').first()),
    mentions: await box(page.getByTestId('social-mentions')),
  }
}

for (const width of VIEWPORTS) {
  // Below this the name placeholder is wide enough to wrap the metrics row onto
  // its own line, where its position depends on the length of the real name.
  const comparePosition = width >= 1024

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
    // Content below the sticky subheader must start at the same y, otherwise the
    // whole page jumps when the skeleton is replaced. One pixel of slack because
    // the placeholders and the real text sit on different baselines.
    expect(
      Math.abs((skeleton.vertical?.contentTop ?? 0) - (real.vertical?.contentTop ?? 0)),
    ).toBeLessThanOrEqual(1)
    expect(skeleton.mentions.width).toBe(real.mentions.width)
    expect(skeleton.mentions.height).toBe(real.mentions.height)
    expect(skeleton.likes.height).toBe(real.likes.height)
    expect(Math.abs(skeleton.likes.width - real.likes.width)).toBeLessThanOrEqual(LIKES_TOLERANCE)

    if (comparePosition) {
      expect(skeleton.mentions.x).toBe(real.mentions.x)
      // An empty placeholder sits on a different baseline to a button with text.
      expect(Math.abs(skeleton.mentions.y - real.mentions.y)).toBeLessThanOrEqual(1)
      expect(Math.abs(skeleton.likes.x - real.likes.x)).toBeLessThanOrEqual(LIKES_TOLERANCE)
    }
  })
}
