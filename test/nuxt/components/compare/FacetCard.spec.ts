import { describe, expect, it, vi } from 'vite-plus/test'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import FacetCard from '~/components/Compare/FacetCard.vue'

vi.mock('~/composables/useSettings', () => ({
  useRelativeDates: () => ref(false),
  useSettings: () => ({
    settings: ref({ relativeDates: false }),
  }),
  useAccentColor: () => ({}),
  initAccentOnPrehydrate: () => {},
}))

describe('FacetCard', () => {
  it('makes values with tooltips keyboard focusable', async () => {
    const component = await mountSuspended(FacetCard, {
      props: {
        label: 'Deprecated',
        values: [{ raw: false, display: 'No', status: 'good', tooltip: 'Not deprecated' }],
        headers: ['vue'],
      },
    })

    const trigger = component.find('span[tabindex="0"]')
    expect(trigger.exists()).toBe(true)
    expect(trigger.text()).toContain('No')
  })
})
