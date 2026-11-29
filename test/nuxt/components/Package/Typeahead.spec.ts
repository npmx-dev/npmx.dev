import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PackageTypeahead from '~/components/Package/Typeahead.vue'

const mockFetch = vi.fn()
vi.stubGlobal('$fetch', mockFetch)

const mount = (props: Record<string, unknown> = {}) =>
  mountSuspended(PackageTypeahead, {
    props: { inputId: 'typeahead-test', label: 'Search', ...props },
  })

type Wrapper = Awaited<ReturnType<typeof mount>>

// Results can't be picked until the search for what's typed has landed
async function search(component: Wrapper, text: string) {
  const input = component.find('input')
  await input.trigger('focus')
  await input.setValue(text)
  await vi.waitFor(() => {
    expect(component.findAll('[role="option"]').length).toBeGreaterThan(0)
    expect(component.find('[role="option"][aria-disabled]').exists()).toBe(false)
  })
  return input
}

describe('PackageTypeahead', () => {
  beforeEach(() => {
    mockFetch.mockReset()
    mockFetch.mockResolvedValue({
      objects: [
        { package: { name: 'zod', description: 'TypeScript-first schema validation' } },
        { package: { name: 'valibot', description: 'Modular schema library' } },
      ],
      total: 2,
      time: new Date().toISOString(),
    })
  })

  it('emits submit with an exact match flag when nothing is highlighted', async () => {
    const component = await mount()
    const input = component.find('input')
    await input.setValue('zod')
    await input.trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() => expect(component.emitted('submit')).toEqual([['zod', true]]))

    mockFetch.mockResolvedValue({ objects: [], total: 0, time: new Date().toISOString() })
    await input.setValue('https://npmx.dev/collections/a/b')
    await input.trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() =>
      expect(component.emitted('submit')?.[1]).toEqual(['https://npmx.dev/collections/a/b', false]),
    )
  })

  it('emits select for the highlighted result, skipping excluded names', async () => {
    const component = await mount({ exclude: ['zod'] })
    const input = await search(component, 'schema')
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })

    expect(component.emitted('select')).toEqual([['valibot']])
  })

  it('navigates options even with keyboard shortcuts disabled', async () => {
    const { settings } = useSettings()
    const previous = settings.value.keyboardShortcuts
    settings.value.keyboardShortcuts = false
    try {
      const component = await mount()
      const input = await search(component, 'schema')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'Enter' })

      expect(component.emitted('select')).toEqual([['zod']])
    } finally {
      settings.value.keyboardShortcuts = previous
    }
  })

  it('puts leading options before results', async () => {
    const component = await mount({ leadingOptions: [{ value: 'special', label: 'Special' }] })
    const input = await search(component, 'schema')
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })

    expect(component.emitted('select')).toEqual([['special']])
  })

  it("doesn't pick the previous query's results while the next one loads", async () => {
    const component = await mount()
    const input = await search(component, 'schema')

    let resolveNext!: (value: unknown) => void
    mockFetch.mockReturnValue(new Promise(resolve => (resolveNext = resolve)))
    await input.setValue('vue')
    expect(component.find('[role="option"][aria-disabled]').exists()).toBe(true)
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })
    await component.findAll('[role="option"]')[0]!.trigger('click')
    expect(component.emitted('select')).toBeUndefined()

    resolveNext({
      objects: [{ package: { name: 'vue', description: 'The progressive framework' } }],
      total: 1,
      time: new Date().toISOString(),
    })
    await vi.waitFor(() =>
      expect(component.find('[role="option"][aria-disabled]').exists()).toBe(false),
    )
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })
    expect(component.emitted('select')).toEqual([['vue']])
  })

  it('leaves keys to an IME while it is composing', async () => {
    const component = await mount()
    const input = await search(component, 'schema')
    await input.trigger('keydown', { key: 'ArrowDown', isComposing: true })
    await input.trigger('keydown', { key: 'Enter', isComposing: true })

    expect(component.find('input').attributes('aria-activedescendant')).toBeUndefined()
    expect(component.emitted('select')).toBeUndefined()
    expect(component.emitted('submit')).toBeUndefined()
  })

  it('reports the popup as expanded while a search is in flight', async () => {
    mockFetch.mockReturnValue(new Promise(() => {}))
    const component = await mount()
    const input = component.find('input')
    await input.trigger('focus')
    await input.setValue('zod')

    const listbox = component.find('[role="listbox"]')
    expect(listbox.exists()).toBe(true)
    expect(component.find('[role="status"]').exists()).toBe(true)
    expect(input.attributes('aria-expanded')).toBe('true')
    expect(input.attributes('aria-controls')).toBe(listbox.attributes('id'))
  })

  it('closes the list when focus moves out of the input', async () => {
    const component = await mount({ leadingOptions: [{ value: 'special', label: 'Special' }] })
    const input = component.find('input')
    await input.trigger('focus')
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(component.find('[role="listbox"]').exists()).toBe(true)

    input.element.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }),
    )
    await nextTick()

    expect(component.find('[role="listbox"]').exists()).toBe(false)
  })

  it('keeps the list open when focus is lost to the page', async () => {
    const component = await mount({ leadingOptions: [{ value: 'special', label: 'Special' }] })
    const input = component.find('input')
    await input.trigger('focus')
    await input.trigger('keydown', { key: 'ArrowDown' })

    input.element.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await nextTick()

    expect(component.find('[role="listbox"]').exists()).toBe(true)
  })

  it('submits a version spec without waiting for the search', async () => {
    mockFetch.mockReturnValue(new Promise(() => {}))
    const component = await mount()
    const input = component.find('input')
    await input.trigger('focus')
    await input.setValue('lodash@3.10.1')
    await input.trigger('keydown', { key: 'Enter' })

    expect(component.emitted('submit')).toEqual([['lodash@3.10.1', false]])
  })

  it('leaves page scrolling alone when there are no options to move through', async () => {
    const component = await mount()
    const input = component.find('input')
    await input.trigger('focus')

    const prevented: Record<string, boolean> = {}
    for (const key of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      input.element.dispatchEvent(event)
      prevented[key] = event.defaultPrevented
    }

    expect(prevented).toEqual({ ArrowDown: false, ArrowUp: false, PageDown: false, PageUp: false })
  })
})
