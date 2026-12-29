import type { VueWrapper } from '@vue/test-utils'
import type { ContributorsOverview } from '#shared/types/contributors'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { CONTRIBUTOR_PROFILE, CONTRIBUTORS_OVERVIEW } from '~~/test/fixtures/contributors'
import ContributorProfilePage from '~/pages/contributors/[username].vue'

describe('contributor profile page', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    clearNuxtData()
    clearNuxtState('contributors-overview')
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('shows the profile and its highlights', async () => {
    registerEndpoint('/api/contributor-stats/octo-grace', () => CONTRIBUTOR_PROFILE)
    wrapper = await mountSuspended(ContributorProfilePage, { route: '/contributors/octo-grace' })

    await vi.waitFor(() => expect(wrapper!.text()).toContain('feat: add styling'))
    expect(wrapper.get('h1').text()).toBe('octo-grace')
    expect(wrapper.text()).toContain('#2 of 3 contributors')
  })

  it('keeps the numbers of the overview when the server has newer ones', async () => {
    useState('contributors-overview', () => shallowRef<ContributorsOverview | null>(null)).value =
      CONTRIBUTORS_OVERVIEW
    registerEndpoint('/api/contributor-stats/octo-grace', () => ({
      ...CONTRIBUTOR_PROFILE,
      contributor: { ...CONTRIBUTOR_PROFILE.contributor, score: 9999 },
    }))
    wrapper = await mountSuspended(ContributorProfilePage, { route: '/contributors/octo-grace' })

    await vi.waitFor(() => expect(wrapper!.text()).toContain('feat: add styling'))
    expect(wrapper.text()).toContain('25')
    expect(wrapper.text()).not.toContain('9,999')
  })

  it('offers a retry when only the highlights are missing', async () => {
    useState('contributors-overview', () => shallowRef<ContributorsOverview | null>(null)).value =
      CONTRIBUTORS_OVERVIEW
    let isAvailable = false
    registerEndpoint('/api/contributor-stats/octo-ada', () => {
      if (!isAvailable) throw createError({ statusCode: 502 })
      return CONTRIBUTOR_PROFILE
    })
    wrapper = await mountSuspended(ContributorProfilePage, { route: '/contributors/octo-ada' })
    await vi.waitFor(() =>
      expect(wrapper!.text()).toContain('Failed to load the first contribution'),
    )

    isAvailable = true
    const button = wrapper.findAll('button').find(element => element.text().includes('Try again'))
    await button!.trigger('click')

    await vi.waitFor(() => expect(wrapper!.text()).toContain('feat: add styling'))
  })

  it('keeps the week selected with the keyboard when the pointer leaves the chart', async () => {
    registerEndpoint('/api/contributor-stats/octo-grace', () => CONTRIBUTOR_PROFILE)
    wrapper = await mountSuspended(ContributorProfilePage, {
      attachTo: document.body,
      route: '/contributors/octo-grace',
    })
    const slider = wrapper.get<HTMLInputElement>('input[type="range"]')
    slider.element.focus()
    await slider.setValue(1)
    const selected = slider.attributes('aria-valuetext')
    expect(selected).toContain('January 26, 2026')

    await slider.element.parentElement!.dispatchEvent(new PointerEvent('pointerleave'))
    await nextTick()

    expect(slider.attributes('aria-valuetext')).toBe(selected)
  })
})
