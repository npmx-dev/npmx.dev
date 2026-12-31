import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { CONTRIBUTORS_OVERVIEW, createContributorStats } from '~~/test/fixtures/contributors'
import ContributorsPage from '~/pages/contributors/index.vue'

describe('contributors page', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    clearNuxtData()
    clearNuxtState('contributors-overview')
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  async function mountPage() {
    registerEndpoint('/api/contributor-stats', () => CONTRIBUTORS_OVERVIEW)
    wrapper = await mountSuspended(ContributorsPage, { route: '/contributors' })
    await vi.waitFor(() => expect(getLogins()).toHaveLength(3))
    return wrapper
  }

  function getLogins() {
    return wrapper!.findAll('ol > li a').map(link => link.attributes('href')?.split('/').at(-1))
  }

  it('lists everyone by points', async () => {
    await mountPage()

    expect(getLogins()).toEqual(['octo-ada', 'octo-grace', 'octo-linus'])
  })

  it('ranks by a kind of contribution', async () => {
    const page = await mountPage()
    await page.get('input[type="radio"][value="fixes"]').setValue(true)

    expect(getLogins()).toEqual(['octo-grace', 'octo-ada'])
  })

  it('follows the kind in the address', async () => {
    await mountPage()
    await navigateTo('/contributors?kind=fixes')
    await vi.waitFor(() => expect(getLogins()).toEqual(['octo-grace', 'octo-ada']))

    await navigateTo('/contributors')
    await vi.waitFor(() => expect(getLogins()).toHaveLength(3))
  })

  it('moves focus to the first new row when showing more', async () => {
    registerEndpoint('/api/contributor-stats', () => ({
      ...CONTRIBUTORS_OVERVIEW,
      contributors: Array.from({ length: 30 }, (_, index) =>
        createContributorStats(`octo-${index + 1}`, { id: index + 1, rank: index + 1 }),
      ),
    }))
    wrapper = await mountSuspended(ContributorsPage, {
      attachTo: document.body,
      route: '/contributors',
    })
    await vi.waitFor(() => expect(getLogins()).toHaveLength(25))

    const button = wrapper.findAll('button').find(element => element.text().includes('Show more'))
    await button!.trigger('click')

    await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('octo-26'))
    expect(getLogins()).toHaveLength(30)
  })

  it('finds a contributor by name', async () => {
    const page = await mountPage()
    await page.get('#contributor-search').setValue('linus')

    expect(getLogins()).toEqual(['octo-linus'])
  })

  it('invites people who are not listed yet', async () => {
    const page = await mountPage()
    await page.get('#contributor-search').setValue('octo-new')

    expect(page.text()).toContain('No octo-new here yet')
  })

  it('shows the totals up to the selected day', async () => {
    const page = await mountPage()
    expect(page.get('dl').text()).toContain('120')

    await page.get('input[type="range"]').setValue(0)

    expect(page.get('dl').text()).not.toContain('120')
    expect(page.text()).toContain('January 19, 2026')
  })

  it('offers a retry when the stats are unavailable', async () => {
    registerEndpoint('/api/contributor-stats', () => {
      throw createError({ statusCode: 502 })
    })
    wrapper = await mountSuspended(ContributorsPage, { route: '/contributors' })

    await vi.waitFor(() => {
      expect(wrapper!.text()).toContain('The contributor stats are not available')
      expect(wrapper!.text()).toContain('Try again')
    })
  })
})
