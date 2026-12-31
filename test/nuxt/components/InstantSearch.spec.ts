import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { VueWrapper } from '@vue/test-utils'
import InstantSearch from '~/components/InstantSearch.vue'
import { useSettings } from '~/composables/useSettings'

describe('InstantSearch', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    const { settings } = useSettings()
    settings.value.instantSearch = true
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    const { resetSettings } = useSettings()
    resetSettings()
  })

  it('keeps focus on the toggle and announces the new state', async () => {
    const { settings } = useSettings()
    wrapper = await mountSuspended(InstantSearch, { attachTo: document.body })

    const onButton = wrapper.get<HTMLButtonElement>('[data-instant-search-on] button')
    const offButton = wrapper.get<HTMLButtonElement>('[data-instant-search-off] button')
    const status = wrapper.get('[role="status"]')

    onButton.element.focus()
    expect(document.activeElement).toBe(onButton.element)

    await onButton.trigger('click')

    expect(settings.value.instantSearch).toBe(false)
    await vi.waitFor(() => expect(document.activeElement).toBe(offButton.element))
    expect(status.text()).toContain('Instant search off')

    await offButton.trigger('click')

    expect(settings.value.instantSearch).toBe(true)
    await vi.waitFor(() => expect(document.activeElement).toBe(onButton.element))
    expect(status.text()).toContain('Instant search on')
  })
})
