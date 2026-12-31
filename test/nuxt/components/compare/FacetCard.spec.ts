import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vite-plus/test'
import FacetCard from '~/components/Compare/FacetCard.vue'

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
