import { expect, test } from './test-utils.ts'

test.describe('Compare Page', () => {
  test('no-dep column renders separately from package columns', async ({ page, goto }) => {
    await goto('/compare?packages=vue,__no_dependency__', { waitUntil: 'hydration' })

    const grid = page.locator('.comparison-grid')
    await expect(grid).toBeVisible({ timeout: 15000 })

    // Should have the no-dep column with special styling
    const noDepColumn = grid.locator('.comparison-cell-nodep')
    await expect(noDepColumn).toBeVisible()

    // The no-dep column should not contain a link
    await expect(noDepColumn.locator('a')).toHaveCount(0)
  })

  test('no-dep column is always last even when packages are added after', async ({
    page,
    goto,
  }) => {
    // Start with vue and no-dep
    await goto('/compare?packages=vue,__no_dependency__', { waitUntil: 'hydration' })

    const grid = page.locator('.comparison-grid')
    await expect(grid).toBeVisible({ timeout: 15000 })

    // Add another package via the input
    const input = page.locator('#package-search')
    await input.fill('nuxt')

    // Wait for search results and click on nuxt
    const nuxtOption = page.getByRole('option').filter({ hasText: 'nuxt' }).first()
    await expect(nuxtOption).toBeVisible({ timeout: 10000 })
    await nuxtOption.click()

    // URL should have no-dep at the end, not in the middle
    await expect(page).toHaveURL(/packages=vue,nuxt,__no_dependency__/)

    // Verify column order in the grid: vue, nuxt, then no-dep
    const headerLinks = grid.locator('.comparison-cell-header a[title]')
    await expect(headerLinks).toHaveCount(2)
    await expect(headerLinks.nth(0)).toContainText('vue')
    await expect(headerLinks.nth(1)).toContainText('nuxt')

    // No-dep should still be visible as the last column
    const noDepColumn = grid.locator('.comparison-cell-nodep')
    await expect(noDepColumn).toBeVisible()
  })

  test('loads install-size data for a scoped package', async ({ page, goto }) => {
    // Intercept the internal API call the browser makes for install-size.
    // The browser will request /api/registry/install-size/@nuxt%2Fkit (encoded slash).
    // Before the fix this would fail to parse and return an error; after it returns 200.
    const installSizeResponse = page.waitForResponse(
      res =>
        res.url().includes('/api/registry/install-size/') &&
        res.url().includes('nuxt') &&
        res.request().method() === 'GET',
      { timeout: 20_000 },
    )

    await goto('/compare?packages=@nuxt/kit,vue', { waitUntil: 'hydration' })

    const response = await installSizeResponse
    expect(response.status()).toBe(200)

    const body = await response.json()
    // The API should return a valid install size object, not an error
    expect(body).toHaveProperty('selfSize')
    expect(body).toHaveProperty('totalSize')
  })

  test('loads analysis data for a scoped package', async ({ page, goto }) => {
    const analysisResponse = page.waitForResponse(
      res =>
        res.url().includes('/api/registry/analysis/') &&
        res.url().includes('nuxt') &&
        res.request().method() === 'GET',
      { timeout: 20_000 },
    )

    await goto('/compare?packages=@nuxt/kit,vue', { waitUntil: 'hydration' })

    const response = await analysisResponse
    expect(response.status()).toBe(200)

    const body = await response.json()
    expect(body).toHaveProperty('package', '@nuxt/kit')
    expect(body).toHaveProperty('moduleFormat', 'esm')
  })
})

test('package stats recover from an unknown tag without losing the date range', async ({
  page,
  goto,
}) => {
  await goto('/package-stats/vue/v/llatest?end=2026-11-16&start=2025-11-18', {
    waitUntil: 'hydration',
  })

  const message = page.getByText('No version or tag “llatest” found for vue.')
  await expect(message).toBeVisible()
  await page.getByRole('link', { name: 'View latest stats' }).click()

  await expect(page).toHaveURL(
    url =>
      url.pathname === '/package-stats/vue/v/latest' &&
      url.searchParams.get('start') === '2025-11-18' &&
      url.searchParams.get('end') === '2026-11-16',
  )
  const mainInfo = page.getByRole('heading', { name: 'Main Information' }).locator('..')
  await expect(mainInfo.getByText('MIT', { exact: true })).toBeVisible()
  await expect(message).toHaveCount(0)
})

test.describe('Package Page', () => {
  test('CopyToClipboardButton is fully unoccluded', async ({ page, goto }) => {
    await goto('/package/vue', { waitUntil: 'hydration' })

    const packageHeading = page.locator('h1').first()
    await expect(packageHeading).toBeVisible({ timeout: 10000 })

    const copyButton = page
      .locator('button[aria-label="copy"]')
      .filter({ hasText: /copy/i })
      .first()

    // Hover the button's group container (its parent) to trigger its visibility
    await copyButton.locator('..').hover()

    await expect(copyButton).toBeVisible({ timeout: 10000 })
    await copyButton.hover()

    const box = await copyButton.boundingBox()
    if (!box) throw new Error('Copy button has no bounding box')

    const OFFSET = 3

    // Define 5-point check (4 corners + center) for maximum coverage
    const points: { x: number; y: number }[] = [
      { x: box.x + OFFSET, y: box.y + OFFSET }, // top-left
      { x: box.x + box.width - OFFSET, y: box.y + OFFSET }, // top-right
      { x: box.x + box.width / 2, y: box.y + box.height / 2 }, // center
      { x: box.x + OFFSET, y: box.y + box.height - OFFSET }, // bottom-left
      { x: box.x + box.width - OFFSET, y: box.y + box.height - OFFSET }, // bottom-right
    ]

    for (const { x, y } of points) {
      const result = await page.evaluate(
        ({ pointX, pointY }) => {
          const el = document.elementFromPoint(pointX, pointY)
          // Ensure the element at this point is the button or contained within it
          const isOnTop = el?.closest('button[aria-label="copy"]') !== null
          return { isOnTop, tagName: el?.tagName, className: el?.className }
        },
        { pointX: x, pointY: y },
      )
      expect(
        result.isOnTop,
        `Button is occluded at point (${x.toFixed(0)}, ${y.toFixed(0)}) by <${result.tagName} "${result.className}">`,
      ).toBe(true)
    }
  })

  test('AccountMenu dropdown items are clickable on package pages', async ({ page, goto }) => {
    await goto('/package/vue', { waitUntil: 'hydration' })

    await page.getByRole('button', { name: /^connect$/i }).click()
    const items = page.getByRole('menuitem')
    await expect(items.first()).toBeVisible()

    // Verify each menu item is the topmost element at its own center.
    for (const item of await items.all()) {
      const box = await item.boundingBox()
      if (!box) throw new Error('Menu item has no bounding box')
      const cx = box.x + box.width / 2
      const cy = box.y + box.height / 2

      const hit = await page.evaluate(
        ({ x, y }) => {
          const el = document.elementFromPoint(x, y)
          return {
            insideMenuitem: el?.closest('[role="menuitem"]') !== null,
            occluderTag: el?.tagName,
            occluderClass: typeof el?.className === 'string' ? el.className.slice(0, 100) : '',
            occluderText: el?.textContent?.trim().slice(0, 60),
          }
        },
        { x: cx, y: cy },
      )

      expect(
        hit.insideMenuitem,
        `Menu item center (${cx.toFixed(0)}, ${cy.toFixed(0)}) is occluded by <${hit.occluderTag} class="${hit.occluderClass}">${hit.occluderText ? ` "${hit.occluderText}"` : ''}`,
      ).toBe(true)
    }
  })
})

test.describe('Search Pages', () => {
  test('/search?q=vue → keyboard navigation (arrow keys + enter)', async ({ page, goto }) => {
    await goto('/search?q=vue', { waitUntil: 'hydration' })

    await expect(page.locator('text=/found \\d+|showing \\d+/i').first()).toBeVisible({
      timeout: 15000,
    })

    const firstResult = page.locator('[data-result-index="0"]').first()
    await expect(firstResult).toBeVisible()

    // Global keyboard navigation works regardless of focus
    // ArrowDown selects the next result
    await page.keyboard.press('ArrowDown')

    // ArrowUp selects the previous result
    await page.keyboard.press('ArrowUp')

    // Enter navigates to the selected result
    // URL is /package/vue or /org/vue or /user/vue. Not /vue
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/(package|org|user)\/vue/)
  })

  test('/search?q=vue → ArrowDown navigates only between results, not keyword buttons', async ({
    page,
    goto,
  }) => {
    await goto('/search?q=vue', { waitUntil: 'hydration' })

    await expect(page.locator('text=/found \\d+|showing \\d+/i').first()).toBeVisible({
      timeout: 15000,
    })

    const firstResult = page.locator('[data-result-index="0"]').first()
    const secondResult = page.locator('[data-result-index="1"]').first()
    await expect(firstResult).toBeVisible()
    await expect(secondResult).toBeVisible()

    // ArrowDown from input focuses the first result
    await page.keyboard.press('ArrowDown')
    await expect(firstResult).toBeFocused()

    // Second ArrowDown focuses the second result (not a keyword button within the first)
    await page.keyboard.press('ArrowDown')
    await expect(secondResult).toBeFocused()
  })

  test('/search?q=vue → ArrowUp from first result returns focus to search input', async ({
    page,
    goto,
  }) => {
    await goto('/search?q=vue', { waitUntil: 'hydration' })

    await expect(page.locator('text=/found \\d+|showing \\d+/i').first()).toBeVisible({
      timeout: 15000,
    })

    // Navigate to first result
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('[data-result-index="0"]').first()).toBeFocused()

    // ArrowUp returns to the search input
    await page.keyboard.press('ArrowUp')
    await expect(page.locator('input[type="search"]')).toBeFocused()
  })

  test('/search?q=vue → "/" focuses the search input from results', async ({ page, goto }) => {
    await goto('/search?q=vue', { waitUntil: 'hydration' })

    await expect(page.locator('text=/found \\d+|showing \\d+/i').first()).toBeVisible({
      timeout: 15000,
    })

    await page.locator('[data-result-index="0"]').first().focus()
    await page.keyboard.press('/')
    await expect(page.locator('input[type="search"]')).toBeFocused()
  })

  test('/ (homepage) → search, keeps focus on search input', async ({ page, goto }) => {
    await goto('/', { waitUntil: 'hydration' })

    const homeSearchInput = page.locator('#home-search')
    await homeSearchInput.click()
    await page.keyboard.type('vue')

    // Wait for navigation to /search (debounce is 250ms)
    await expect(page).toHaveURL(/\/search/, { timeout: 10000 })

    await expect(page.locator('[data-result-index="0"]').first()).toBeVisible({
      timeout: 15000,
    })

    // Home search input should be gone (we're on /search now)
    await expect(homeSearchInput).not.toBeVisible()

    // Header search input should now exist and be focused
    const headerSearchInput = page.locator('#header-search')
    await expect(headerSearchInput).toBeVisible()
    await expect(headerSearchInput).toBeFocused()
  })

  test('/settings → search, keeps focus on search input', async ({ page, goto }) => {
    await goto('/settings', { waitUntil: 'hydration' })

    const searchInput = page.locator('input[type="search"]')
    await expect(searchInput).toBeVisible()

    await searchInput.click()
    await searchInput.fill('vue')

    await expect(page).toHaveURL(/\/search/, { timeout: 10000 })

    await expect(page.locator('[data-result-index="0"]').first()).toBeVisible({
      timeout: 15000,
    })

    const headerSearchInput = page.locator('#header-search')
    await expect(headerSearchInput).toBeFocused()
  })
})

test.describe('Keyboard Shortcuts', () => {
  test('"c" navigates to /compare', async ({ page, goto }) => {
    await goto('/settings', { waitUntil: 'hydration' })

    await page.keyboard.press('c')

    await expect(page).toHaveURL(/\/compare/)
  })

  test('"c" does not navigate when any modifier key is pressed', async ({ page, goto }) => {
    await goto('/settings', { waitUntil: 'hydration' })

    await page.keyboard.press('Shift+c')
    await expect(page).toHaveURL(/\/settings/)
    await page.keyboard.press('Control+c')
    await expect(page).toHaveURL(/\/settings/)
    await page.keyboard.press('Alt+c')
    await expect(page).toHaveURL(/\/settings/)
    await page.keyboard.press('Meta+c')
    await expect(page).toHaveURL(/\/settings/)
    await page.keyboard.press('ControlOrMeta+Shift+c')
    await expect(page).toHaveURL(/\/settings/)
  })

  test('"c" on package page navigates to /compare with package pre-filled', async ({
    page,
    goto,
  }) => {
    await goto('/package/vue', { waitUntil: 'hydration' })

    await page.keyboard.press('c')

    // Should navigate to /compare with the package in the query
    await expect(page).toHaveURL(/\/compare\?packages=vue/)
  })

  test('"c" does not navigate when search input is focused', async ({ page, goto }) => {
    await goto('/settings', { waitUntil: 'hydration' })

    const searchInput = page.locator('#header-search')
    await searchInput.focus()
    await expect(searchInput).toBeFocused()

    await page.keyboard.press('c')

    // Should still be on settings, not navigated to compare
    await expect(page).toHaveURL(/\/settings/)
    // The 'c' should have been typed into the input
    await expect(searchInput).toHaveValue('c')
  })

  test('typing in a select picks an option instead of triggering a shortcut', async ({
    page,
    goto,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem('npmx-settings', JSON.stringify({ selectedLocale: 'ru-RU' }))
    })
    await goto('/settings', { waitUntil: 'hydration' })

    const themeSelect = page.locator('#theme-select')
    await expect(themeSelect.locator('option:checked')).toHaveText('Системная')
    await themeSelect.selectOption('dark')
    await themeSelect.focus()

    // `page.keyboard` only knows the US layout, so send the Cyrillic "с" key through CDP
    const cdp = await page.context().newCDPSession(page)
    const pressCyrillicC = () =>
      cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'с', code: 'KeyC', text: 'с' })

    await pressCyrillicC()
    await expect(themeSelect).toHaveValue('system')
    await expect(page).toHaveURL(/\/settings/)

    // The same key still works as a shortcut outside of the select
    await themeSelect.blur()
    await pressCyrillicC()
    await expect(page).toHaveURL(/\/compare/)
  })

  test('"c" on package page does not navigate when any modifier key is pressed', async ({
    page,
    goto,
  }) => {
    await goto('/package/vue', { waitUntil: 'hydration' })

    await page.keyboard.press('Shift+c')
    await expect(page).toHaveURL(/\/vue/)
    await page.keyboard.press('Control+c')
    await expect(page).toHaveURL(/\/vue/)
    await page.keyboard.press('Alt+c')
    await expect(page).toHaveURL(/\/vue/)
    await page.keyboard.press('Meta+c')
    await expect(page).toHaveURL(/\/vue/)
    await page.keyboard.press('ControlOrMeta+Shift+c')
    await expect(page).toHaveURL(/\/vue/)
  })

  test('"," navigates to /settings', async ({ page, goto }) => {
    await goto('/compare', { waitUntil: 'hydration' })

    await page.keyboard.press(',')

    await expect(page).toHaveURL(/\/settings/)
  })

  test('"," does not navigate when any modifier key is pressed', async ({ page, goto }) => {
    await goto('/settings', { waitUntil: 'hydration' })

    const searchInput = page.locator('#header-search')
    await searchInput.focus()
    await expect(searchInput).toBeFocused()

    await page.keyboard.press('Shift+,')
    await expect(page).toHaveURL(/\/settings/)
    await page.keyboard.press('Control+,')
    await expect(page).toHaveURL(/\/settings/)
    await page.keyboard.press('Alt+,')
    await expect(page).toHaveURL(/\/settings/)
    await page.keyboard.press('Meta+,')
    await expect(page).toHaveURL(/\/settings/)
    await page.keyboard.press('ControlOrMeta+Shift+,')
    await expect(page).toHaveURL(/\/settings/)
  })
})

test.describe('Keyboard Shortcuts disabled', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('npmx-settings', JSON.stringify({ keyboardShortcuts: false }))
    })
  })

  test('"," (header) does not navigate to /settings when shortcuts are disabled', async ({
    page,
    goto,
  }) => {
    await goto('/compare', { waitUntil: 'hydration' })

    await page.keyboard.press(',')

    await expect(page).toHaveURL(/\/compare/)
  })

  test('"/" (global) does not focus search input when shortcuts are disabled', async ({
    page,
    goto,
  }) => {
    await goto('/search?q=vue', { waitUntil: 'hydration' })

    await expect(page.locator('text=/found \\d+|showing \\d+/i').first()).toBeVisible({
      timeout: 15000,
    })

    // Focus a non-input element so "/" would normally steal focus to search
    await page.locator('[data-result-index="0"]').first().focus()

    await page.keyboard.press('/')

    await expect(page.locator('input[type="search"]')).not.toBeFocused()
  })

  test('"d" (package) does not navigate to docs when shortcuts are disabled', async ({
    page,
    goto,
  }) => {
    await goto('/package/vue', { waitUntil: 'hydration' })

    await page.keyboard.press('d')

    await expect(page).toHaveURL(/\/package\/vue$/)
  })
})
