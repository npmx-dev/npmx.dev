import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import SecuritySourceToggle from '~/components/SecuritySourceToggle.client.vue'

describe('SecuritySourceToggle', () => {
  let wrapper: VueWrapper | undefined

  afterEach(async () => {
    wrapper?.unmount()
    wrapper = undefined
    // specs share localStorage; later Nuxt apps must boot with default settings
    await nextTick()
    localStorage.removeItem('npmx-settings')
  })

  async function mountAndOpenWithKeyboard() {
    wrapper = await mountSuspended(SecuritySourceToggle, { attachTo: document.body })
    const trigger = wrapper.get<HTMLButtonElement>('button[aria-haspopup]')
    trigger.element.focus()
    // a keyboard-activated button click carries no pointer detail
    trigger.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    await vi.waitFor(() => {
      expect(document.querySelector('[role="menu"]')).not.toBeNull()
    })
    return trigger
  }

  it('moves focus to the first item when opened with the keyboard', async () => {
    await mountAndOpenWithKeyboard()

    const firstItem = document.querySelector('[role="menuitemcheckbox"]')
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(firstItem)
    })
  })

  it('does not let arrow keys inside the menu reach page-level handlers', async () => {
    await mountAndOpenWithKeyboard()
    const firstItem = document.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(firstItem)
    })

    const pageHandler = vi.fn()
    window.addEventListener('keydown', pageHandler)
    try {
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        cancelable: true,
      })
      firstItem.dispatchEvent(event)

      expect(pageHandler).not.toHaveBeenCalled()
      expect(event.defaultPrevented).toBe(true)
    } finally {
      window.removeEventListener('keydown', pageHandler)
    }
  })

  it('restores focus to the trigger when Escape is pressed inside the menu', async () => {
    const trigger = await mountAndOpenWithKeyboard()
    const firstItem = document.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(firstItem)
    })

    firstItem.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )

    await vi.waitFor(() => {
      expect(document.querySelector('[role="menu"]')).toBeNull()
    })
    expect(document.activeElement).toBe(trigger.element)
  })

  it('opens with ArrowDown on the trigger and focuses the first item', async () => {
    wrapper = await mountSuspended(SecuritySourceToggle, { attachTo: document.body })
    const trigger = wrapper.get<HTMLButtonElement>('button[aria-haspopup]')
    trigger.element.focus()
    await trigger.trigger('keydown', { key: 'ArrowDown' })

    const firstItem = await vi.waitFor(() => {
      const item = document.querySelector('[role="menuitemcheckbox"]')
      expect(item).not.toBeNull()
      return item
    })
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(firstItem)
    })
  })

  it('does not move focus into the menu when opened with a pointer', async () => {
    wrapper = await mountSuspended(SecuritySourceToggle, { attachTo: document.body })
    const trigger = wrapper.get<HTMLButtonElement>('button[aria-haspopup]')
    trigger.element.focus()
    trigger.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))

    await vi.waitFor(() => {
      expect(document.querySelector('[role="menu"]')).not.toBeNull()
    })
    await nextTick()
    expect(document.activeElement).toBe(trigger.element)
  })

  it('keeps menu items out of the tab order and closes the menu on Tab', async () => {
    await mountAndOpenWithKeyboard()
    for (const item of document.querySelectorAll('[role="menuitemcheckbox"]')) {
      expect(item.getAttribute('tabindex')).toBe('-1')
    }
    const firstItem = document.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(firstItem)
    })

    firstItem.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
    )

    await vi.waitFor(() => {
      expect(document.querySelector('[role="menu"]')).toBeNull()
    })
  })

  it('keeps an unavailable source focusable for arrow-key navigation, without toggling it', async () => {
    await mountAndOpenWithKeyboard()
    const items = [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')]
    // the test runtime config has no socketConfigured flag, so Socket is unavailable
    const unavailable = items.find(item => item.getAttribute('aria-disabled') === 'true')
    if (!unavailable) throw new Error('expected an unavailable source')

    const index = items.indexOf(unavailable)
    for (let i = 0; i < index; i++) {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      )
    }
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(unavailable)
    })

    const checked = unavailable.getAttribute('aria-checked')
    unavailable.click()
    await nextTick()
    expect(unavailable.getAttribute('aria-checked')).toBe(checked)
  })
})
