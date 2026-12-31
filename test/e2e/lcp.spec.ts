import type { Page } from '@playwright/test'
import { expect, test } from './test-utils.ts'

interface LargestContentfulPaintEntry extends PerformanceEntry {
  element: Element | null
  size: number
}

declare global {
  interface Window {
    largestContentfulPaint: LargestContentfulPaintEntry[]
  }
}

async function observeLargestContentfulPaint(page: Page) {
  await page.addInitScript(() => {
    window.largestContentfulPaint = []
    new PerformanceObserver(list => {
      for (const entry of list.getEntries() as LargestContentfulPaintEntry[]) {
        window.largestContentfulPaint.push(entry)
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true })
  })
}

// Noodle campaigns can hide the tagline, so pin the clock to a day with none.
const NO_NOODLE_DAY = new Date('2026-01-15T12:00:00Z')

const HERO = ['#intro-header-noodle-default', '#intro-header-tagline', 'main search']

test.describe('Home page largest contentful paint', () => {
  for (const viewport of [
    { width: 412, height: 915 },
    { width: 1350, height: 940 },
  ]) {
    test(`tagline at ${viewport.width}x${viewport.height}`, async ({ page, goto }) => {
      await page.setViewportSize(viewport)
      await page.clock.install({ time: NO_NOODLE_DAY })
      await observeLargestContentfulPaint(page)
      await goto('/', { waitUntil: 'hydration' })

      const withoutEntranceMotion = await page.evaluate(
        selectors =>
          selectors.filter(selector => {
            const keyframes = (document.querySelector(selector)?.getAnimations() ?? []).flatMap(
              animation =>
                animation.effect instanceof KeyframeEffect ? animation.effect.getKeyframes() : [],
            )
            return (
              !keyframes.some(keyframe => keyframe.transform && keyframe.transform !== 'none') ||
              keyframes.some(keyframe => keyframe.opacity === '0')
            )
          }),
        HERO,
      )
      expect(withoutEntranceMotion).toEqual([])

      await page.waitForLoadState('networkidle')
      const lcpId = await page.evaluate(() => window.largestContentfulPaint.at(-1)?.element?.id)
      expect(lcpId).toBe('intro-header-tagline')
    })
  }
})
