import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import ReadmeTocDropdown from '~/components/ReadmeTocDropdown.vue'

const toc = [
  { text: 'Installation', id: 'installation', depth: 2 },
  { text: 'Usage', id: 'usage', depth: 2 },
]

describe('ReadmeTocDropdown', () => {
  let wrapper: VueWrapper | undefined

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.querySelector('[role="listbox"]')?.remove()
  })

  it('navigates to the highlighted section on Enter', async () => {
    const router = useRouter()
    await router.replace({ path: '/', hash: '' })

    wrapper = await mountSuspended(ReadmeTocDropdown, {
      props: { toc },
      attachTo: document.body,
    })
    const trigger = wrapper.get('button')

    await trigger.trigger('click')
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'Enter' })

    await vi.waitFor(() => {
      expect(router.currentRoute.value.hash).toBe('#usage')
      expect(document.querySelector('[role="listbox"]')).toBeNull()
    })
    expect(document.activeElement).toBe(trigger.element)
  })

  it('scrolls the highlighted item into view while navigating a long TOC', async () => {
    const longToc = Array.from({ length: 40 }, (_, index) => ({
      text: `Section ${index + 1}`,
      id: `section-${index + 1}`,
      depth: 2,
    }))

    wrapper = await mountSuspended(ReadmeTocDropdown, {
      props: { toc: longToc },
      attachTo: document.body,
    })
    const trigger = wrapper.get('button')

    await trigger.trigger('click')
    const listbox = document.querySelector<HTMLElement>('[role="listbox"]')
    expect(listbox).not.toBeNull()

    for (let i = 0; i < 20; i++) {
      await trigger.trigger('keydown', { key: 'ArrowDown' })
    }

    await vi.waitFor(() => {
      expect(listbox!.scrollTop).toBeGreaterThan(0)
    })
  })
})
