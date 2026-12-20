import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import SocialMentions from '~/components/Package/SocialMentions.vue'

describe('PackageSocialMentions', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    clearNuxtData()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
  })

  it('shows a spinner in place of the label while loading', async () => {
    let resolveMentions!: (value: { totalMentions: number }) => void
    registerEndpoint(
      '/api/social/mentions/loading-pkg',
      () =>
        new Promise<{ totalMentions: number }>(resolve => {
          resolveMentions = resolve
        }),
    )

    wrapper = await mountSuspended(SocialMentions, {
      props: { packageName: 'loading-pkg' },
      attachTo: document.body,
    })

    const link = wrapper.get('[data-testid="social-mentions"]')
    expect(link.find('[class*="ring-resize"]').exists()).toBe(true)
    expect(link.text()).toBe('')
    expect(link.attributes('aria-label')).toBe('View mentions on Bluesky')
    expect(link.attributes('aria-busy')).toBe('true')

    resolveMentions({ totalMentions: 5 })

    await vi.waitFor(() => {
      expect(wrapper?.get('[data-testid="social-mentions"]').text()).toBe('5')
    })
    const loadedLink = wrapper.get('[data-testid="social-mentions"]')
    expect(loadedLink.attributes('aria-busy')).toBe('false')
    expect(loadedLink.find('[class*="ring-resize"]').exists()).toBe(false)
  })

  it('shows 0 when there are no mentions', async () => {
    registerEndpoint('/api/social/mentions/zero-pkg', () => ({ totalMentions: 0 }))

    wrapper = await mountSuspended(SocialMentions, {
      props: { packageName: 'zero-pkg' },
      attachTo: document.body,
    })

    await vi.waitFor(() => {
      expect(wrapper?.get('[data-testid="social-mentions"]').attributes('aria-label')).toBe(
        '0 mentions on Bluesky',
      )
    })
    expect(wrapper.get('[data-testid="social-mentions"]').text()).toBe('0')
  })

  it('renders 99+ for capped counts', async () => {
    registerEndpoint('/api/social/mentions/popular-pkg', () => ({
      totalMentions: 99,
      isCapped: true,
    }))

    wrapper = await mountSuspended(SocialMentions, {
      props: { packageName: 'popular-pkg' },
      attachTo: document.body,
    })

    await vi.waitFor(() => {
      expect(wrapper?.text()).toContain('99+')
    })
  })

  it('links to the exact npmx.dev package URL search', async () => {
    registerEndpoint('/api/social/mentions/vue', () => ({ totalMentions: 12 }))

    wrapper = await mountSuspended(SocialMentions, {
      props: { packageName: 'vue' },
      attachTo: document.body,
    })

    await vi.waitFor(() => {
      expect(wrapper?.text()).toContain('12')
    })

    const link = wrapper.get('[data-testid="social-mentions"]')
    expect(link.attributes('href')).toBe(
      `https://bsky.app/search?q=${encodeURIComponent('npmx.dev/package/vue')}`,
    )
    expect(link.attributes('aria-label')).toBe('12 mentions on Bluesky')
    expect(link.find('[class*="external-link"]').exists()).toBe(true)
  })

  it('renders nothing when the lookup fails', async () => {
    registerEndpoint('/api/social/mentions/broken-pkg', () => {
      throw createError({ statusCode: 500, statusMessage: 'Failed' })
    })

    wrapper = await mountSuspended(SocialMentions, {
      props: { packageName: 'broken-pkg' },
      attachTo: document.body,
    })

    await vi.waitFor(() => {
      expect(wrapper?.find('[data-testid="social-mentions"]').exists()).toBe(false)
    })
  })

  it('refetches once when the package changes', async () => {
    const requests: Record<string, number> = { 'first-pkg': 0, 'second-pkg': 0 }
    registerEndpoint('/api/social/mentions/first-pkg', () => {
      requests['first-pkg']!++
      return { totalMentions: 2 }
    })
    registerEndpoint('/api/social/mentions/second-pkg', () => {
      requests['second-pkg']!++
      return { totalMentions: 7 }
    })

    wrapper = await mountSuspended(SocialMentions, {
      props: { packageName: 'first-pkg' },
      attachTo: document.body,
    })

    await vi.waitFor(() => {
      expect(wrapper?.text()).toContain('2')
    })

    await wrapper.setProps({ packageName: 'second-pkg' })

    await vi.waitFor(() => {
      expect(wrapper?.text()).toContain('7')
    })

    expect(wrapper.get('[data-testid="social-mentions"]').attributes('href')).toBe(
      `https://bsky.app/search?q=${encodeURIComponent('npmx.dev/package/second-pkg')}`,
    )
    expect(requests).toEqual({ 'first-pkg': 1, 'second-pkg': 1 })
  })
})
