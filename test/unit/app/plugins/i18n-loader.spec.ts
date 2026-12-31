import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

let mockSelectedLocale: string | null = null
let mockCurrentLocale = 'en-US'
const mockSetLocale = vi.fn(() => Promise.resolve())
const hooks = new Map<string, () => void>()

const mockNuxtApp = {
  $i18n: {
    locale: {
      get value() {
        return mockCurrentLocale
      },
    },
    locales: { value: [{ code: 'en-US' }, { code: 'nb-NO' }, { code: 'ar-EG' }] },
    setLocale: mockSetLocale,
  },
  hooks: {
    hookOnce: vi.fn((name: string, fn: () => void) => {
      hooks.set(name, () => {
        hooks.delete(name)
        fn()
      })
    }),
  },
}

vi.stubGlobal('defineNuxtPlugin', <T>(plugin: T) => plugin)
vi.stubGlobal('useNuxtApp', () => mockNuxtApp)
vi.stubGlobal('useSettings', () => ({
  settings: { value: { selectedLocale: mockSelectedLocale } },
}))

const plugin = (await import('../../../../app/plugins/i18n-loader.client')).default as unknown as {
  setup: (nuxtApp: typeof mockNuxtApp) => void
}

describe('i18n-loader.client plugin', () => {
  beforeEach(() => {
    mockSelectedLocale = null
    mockCurrentLocale = 'en-US'
    mockSetLocale.mockClear()
    mockNuxtApp.hooks.hookOnce.mockClear()
    hooks.clear()
  })

  it('defers setLocale until app:suspense:resolve so hydration completes in the SSR locale', () => {
    mockSelectedLocale = 'nb-NO'

    plugin.setup(mockNuxtApp)

    expect(mockSetLocale).not.toHaveBeenCalled()
    expect(mockNuxtApp.hooks.hookOnce).toHaveBeenCalledWith(
      'app:suspense:resolve',
      expect.any(Function),
    )

    hooks.get('app:suspense:resolve')?.()
    hooks.get('app:suspense:resolve')?.()
    expect(mockSetLocale).toHaveBeenCalledTimes(1)
    expect(mockSetLocale).toHaveBeenCalledWith('nb-NO')
  })

  it('does not register a hook when the saved locale matches the current locale', () => {
    mockSelectedLocale = 'en-US'

    plugin.setup(mockNuxtApp)

    expect(mockNuxtApp.hooks.hookOnce).not.toHaveBeenCalled()
    expect(mockSetLocale).not.toHaveBeenCalled()
  })

  it('does not register a hook when the saved locale is unsupported or empty', () => {
    mockSelectedLocale = 'xx-YY'
    plugin.setup(mockNuxtApp)
    expect(mockNuxtApp.hooks.hookOnce).not.toHaveBeenCalled()

    mockSelectedLocale = null
    plugin.setup(mockNuxtApp)
    expect(mockNuxtApp.hooks.hookOnce).not.toHaveBeenCalled()
  })
})
