import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { PackageActionBar } from '#components'

describe('PackageActionBar', () => {
  let wrapper: Awaited<ReturnType<typeof mountSuspended>>

  beforeEach(async () => {
    wrapper = await mountSuspended(PackageActionBar, {
      route: '/search?selection=vue',
      attachTo: document.body,
    })
  })

  afterEach(() => {
    wrapper.unmount()
    useSettings().settings.value.keyboardShortcuts = true
  })

  const bar = () => wrapper.get<HTMLElement>('section').element

  function pressIn(target: HTMLElement, key: string) {
    document.body.append(target)
    target.focus()
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key, code: 'KeyB' }))
    target.remove()
  }

  function createCardCheckbox() {
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    checkbox.setAttribute('data-package-card-checkbox', '')
    return checkbox
  }

  describe.each(['b', 'и'])('"%s" key', key => {
    it('focuses the bar', () => {
      pressIn(document.createElement('button'), key)
      expect(document.activeElement).toBe(bar())
    })

    it('focuses the bar from a package card checkbox', () => {
      pressIn(createCardCheckbox(), key)
      expect(document.activeElement).toBe(bar())
    })

    it('is ignored when a select is focused', () => {
      pressIn(document.createElement('select'), key)
      expect(document.activeElement).not.toBe(bar())
    })

    it('is ignored when keyboard shortcuts are disabled', () => {
      useSettings().settings.value.keyboardShortcuts = false
      pressIn(document.createElement('button'), key)
      expect(document.activeElement).not.toBe(bar())
    })
  })

  it('announces the shortcut only when keyboard shortcuts are enabled', async () => {
    const announcement = wrapper.get('[aria-live]')
    expect(bar().getAttribute('aria-keyshortcuts')).toBe('b')
    expect(announcement.text()).toContain('Press "b"')

    useSettings().settings.value.keyboardShortcuts = false
    await nextTick()

    expect(bar().hasAttribute('aria-keyshortcuts')).toBe(false)
    expect(announcement.text()).toContain('1 selected')
    expect(announcement.text()).not.toContain('Press "b"')
  })
})
