import { expect, test } from './test-utils.ts'

test.describe('Contributors', () => {
  test('leads from the leaderboard to a profile', async ({ page, goto }) => {
    await goto('/contributors', { waitUntil: 'hydration' })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('the people behind npmx')

    await page.getByRole('searchbox', { name: 'Find a contributor' }).fill('ada')
    await page
      .getByRole('main')
      .getByRole('listitem')
      .getByRole('link', { name: /octo-ada/ })
      .first()
      .click()

    await expect(page).toHaveURL(/\/contributors\/octo-ada$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('octo-ada')
  })

  test('keeps the kind of contribution in the URL', async ({ page, goto }) => {
    await goto('/contributors', { waitUntil: 'hydration' })
    await page.getByText('Fixes', { exact: true }).click()
    await expect(page).toHaveURL(/kind=fixes/)

    await goto('/contributors?kind=fixes', { waitUntil: 'hydration' })
    await expect(page.getByRole('radio', { name: 'Fixes' })).toBeChecked()
  })

  test('shows every kind of contribution in its color', async ({ page, goto }) => {
    await goto('/contributors', { waitUntil: 'hydration' })

    for (const name of ['Features', 'Fixes', 'Docs and chores', 'Community']) {
      const dot = page.locator('label', { hasText: name }).locator('[aria-hidden]')
      await expect(dot).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    }
    await expect(page.locator('main svg path').first()).not.toHaveCSS('fill', 'rgb(0, 0, 0)')
  })

  test('picks a kind of contribution and a day with the keyboard', async ({ page, goto }) => {
    await goto('/contributors', { waitUntil: 'hydration' })

    await page.getByRole('radio', { name: 'All' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('radio', { name: 'Features' })).toBeChecked()

    const slider = page.getByRole('slider', { name: 'Day to show' })
    await slider.focus()
    await page.keyboard.press('Home')
    await expect(slider).toHaveAttribute('aria-valuetext', /2026, \d+ (person|people)$/)
  })

  test('replays in full screen and returns to the page', async ({ page, goto }) => {
    await goto('/contributors', { waitUntil: 'hydration' })
    const stage = page.getByRole('dialog', { name: 'Everyone at a glance' })

    await page.getByRole('button', { name: 'Replay' }).click()
    await expect(stage).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(stage).toBeVisible()

    await expect(async () => {
      await page.keyboard.press('Escape')
      await expect(stage).toBeHidden({ timeout: 1500 })
    }).toPass()
    const bloom = page.getByRole('img', { name: /One circle per contributor/ })
    await expect(bloom).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Replay' })).toBeFocused()
  })

  test('leads to a profile from a bubble in full screen', async ({ page, goto }) => {
    await goto('/contributors', { waitUntil: 'hydration' })
    await page.getByRole('button', { name: 'Show in full screen' }).click()
    await expect(page.getByRole('dialog', { name: 'Everyone at a glance' })).toBeVisible()

    const { height, width } = page.viewportSize()!
    await expect(async () => {
      await page.mouse.move(width / 2 + 1, height / 2)
      await page.mouse.move(width / 2, height / 2)
      await page.mouse.click(width / 2, height / 2)
      await expect(page).toHaveURL(/\/contributors\/octo-/, { timeout: 1000 })
    }).toPass()
    await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden')
  })

  test('answers with 404 for someone who has not contributed', async ({ page }) => {
    const response = await page.goto('/contributors/nobody-here')

    expect(response?.status()).toBe(404)
  })

  test('serves a card for READMEs', async ({ request }) => {
    const response = await request.get('/api/contributor-stats/octo-ada/card.svg')

    expect(response.headers()['content-type']).toContain('image/svg+xml')
    expect(await response.text()).toContain('octo-ada helps build npmx')
  })
})
