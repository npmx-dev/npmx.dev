import { describe, expect, it, vi } from 'vite-plus/test'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { provideSearchFocus, useSearchFocus } from '~/composables/useGlobalSearch'

describe('provideSearchFocus / useSearchFocus', () => {
  it('focuses the first active registered handler and stops matching after unregister', async () => {
    const inactiveHandler = vi.fn(() => false)
    const activeHandler = vi.fn(() => true)
    let context: ReturnType<typeof provideSearchFocus> | undefined
    let unregisterActive: (() => void) | undefined

    const Child = defineComponent({
      setup() {
        const searchFocus = useSearchFocus()
        searchFocus?.register(inactiveHandler)
        unregisterActive = searchFocus?.register(activeHandler)
        return () => h('div')
      },
    })

    const Root = defineComponent({
      setup() {
        context = provideSearchFocus()
        return () => h(Child)
      },
    })

    await renderToString(createSSRApp(Root))

    expect(context?.focus()).toBe(true)
    expect(inactiveHandler).toHaveBeenCalledTimes(1)
    expect(activeHandler).toHaveBeenCalledTimes(1)

    unregisterActive?.()
    expect(context?.focus()).toBe(false)
    expect(inactiveHandler).toHaveBeenCalledTimes(2)
    expect(activeHandler).toHaveBeenCalledTimes(1)
  })

  it('returns null when called outside a provider', async () => {
    let injected: ReturnType<typeof useSearchFocus> | undefined

    const Standalone = defineComponent({
      setup() {
        injected = useSearchFocus()
        return () => h('div')
      },
    })

    await renderToString(createSSRApp(Standalone))

    expect(injected).toBeNull()
  })
})
