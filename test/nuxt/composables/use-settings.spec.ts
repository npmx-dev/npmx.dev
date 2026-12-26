import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'

describe('useSettings - keyboardShortcuts', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  describe('default value', () => {
    it('should default keyboardShortcuts to true', async () => {
      const { useSettings } = await import('~/composables/useSettings')
      const { settings } = useSettings()
      expect(settings.value.keyboardShortcuts).toBe(true)
    })
  })

  describe('useKeyboardShortcuts composable', () => {
    it('should return true by default', async () => {
      const { useKeyboardShortcuts } = await import('~/composables/useSettings')
      const enabled = useKeyboardShortcuts()
      expect(enabled.value).toBe(true)
    })

    it('should reflect changes made via settings', async () => {
      const { useSettings } = await import('~/composables/useSettings')
      const { useKeyboardShortcuts } = await import('~/composables/useSettings')
      const { settings } = useSettings()
      const enabled = useKeyboardShortcuts()

      settings.value.keyboardShortcuts = false
      expect(enabled.value).toBe(false)

      settings.value.keyboardShortcuts = true
      expect(enabled.value).toBe(true)
    })

    it('should be reactive', async () => {
      const { useSettings } = await import('~/composables/useSettings')
      const { useKeyboardShortcuts } = await import('~/composables/useSettings')
      const { settings } = useSettings()
      const enabled = useKeyboardShortcuts()

      expect(enabled.value).toBe(true)

      settings.value.keyboardShortcuts = false
      expect(enabled.value).toBe(false)
    })
  })
})

describe('useSettings - codeLigatures', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('has a default value of false', async () => {
    const { useSettings } = await import('~/composables/useSettings')
    const codeLigatures = useSettings().settings.value.codeLigatures
    expect(codeLigatures).toBe(false)
  })

  describe('useCodeLigatures', () => {
    it('has a default value of false', async () => {
      const { useCodeLigatures } = await import('~/composables/useSettings')
      const codeLigatures = useCodeLigatures().codeLigatures
      expect(codeLigatures.value).toBe(false)
    })

    it('updates after toggle', async () => {
      const { useCodeLigatures } = await import('~/composables/useSettings')
      const { codeLigatures, toggleCodeLigatures } = useCodeLigatures()
      expect(codeLigatures.value).toBe(false)
      toggleCodeLigatures()
      expect(codeLigatures.value).toBe(true)
    })
  })
})

describe('useSettings - resetSettings', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  // Persisted settings (e.g. selectedLocale) would leak into other test files
  afterEach(() => {
    localStorage.clear()
  })

  it('restores defaults and keeps the selected locale', async () => {
    const { useSettings } = await import('~/composables/useSettings')
    const { settings, resetSettings } = useSettings()

    settings.value.relativeDates = true
    settings.value.keyboardShortcuts = false
    settings.value.accentColorId = 'coral'
    settings.value.sidebar.collapsed = ['readme']
    settings.value.selectedLocale = 'fr-FR'

    resetSettings()

    expect(settings.value.relativeDates).toBe(false)
    expect(settings.value.keyboardShortcuts).toBe(true)
    expect(settings.value.accentColorId).toBeNull()
    expect(settings.value.sidebar.collapsed).toEqual([])
    expect(settings.value.selectedLocale).toBe('fr-FR')
  })

  it('clears theme attributes from the document', async () => {
    const { useSettings } = await import('~/composables/useSettings')
    const { resetSettings } = useSettings()

    document.documentElement.style.setProperty('--accent-color', 'var(--swatch-coral)')
    document.documentElement.dataset.bgTheme = 'slate'
    document.documentElement.dataset.fgTheme = 'contrast'
    document.documentElement.dataset.collapsed = 'readme'

    resetSettings()

    expect(document.documentElement.style.getPropertyValue('--accent-color')).toBe('')
    expect(document.documentElement.dataset.bgTheme).toBeUndefined()
    expect(document.documentElement.dataset.fgTheme).toBeUndefined()
    expect(document.documentElement.dataset.collapsed).toBeUndefined()
  })

  it('reports whether settings are default, ignoring the locale', async () => {
    const { useSettings } = await import('~/composables/useSettings')
    const { settings, resetSettings, areSettingsDefault } = useSettings()

    expect(areSettingsDefault()).toBe(true)

    settings.value.selectedLocale = 'fr-FR'
    expect(areSettingsDefault()).toBe(true)

    settings.value.chartFilter.predictionPoints = 8
    expect(areSettingsDefault()).toBe(false)

    resetSettings()
    expect(areSettingsDefault()).toBe(true)
  })

  it('reports whether chartFilter settings are default and resets them', async () => {
    const { useSettings } = await import('~/composables/useSettings')
    const { settings, resetChartFilter, areChartFilterDefault } = useSettings()

    expect(areChartFilterDefault()).toBe(true)

    settings.value.chartFilter.averageWindow = 3
    settings.value.chartFilter.smoothingTau = 2
    settings.value.chartFilter.anomaliesFixed = false
    settings.value.chartFilter.predictionPoints = 8
    expect(areChartFilterDefault()).toBe(false)

    resetChartFilter()
    expect(areChartFilterDefault()).toBe(true)
    expect(settings.value.chartFilter).toEqual({
      averageWindow: 0,
      smoothingTau: 0,
      anomaliesFixed: true,
      predictionPoints: 4,
    })
  })
})

describe('useSettings - securitySources', () => {
  beforeEach(async () => {
    vi.resetModules()
    // the Nuxt app already loaded useSettings, so vi.resetModules doesn't give
    // a fresh settings singleton: it still holds the 'fr-FR' locale the
    // resetSettings tests set. Any mutation here would persist that to the
    // localStorage every spec iframe shares, and the next Nuxt app to boot
    // would render in French.
    const { useSettings } = await import('~/composables/useSettings')
    const { settings, resetSettings } = useSettings()
    resetSettings()
    settings.value.selectedLocale = null
    await nextTick()
    localStorage.removeItem('npmx-settings')
  })

  // the resetSettings tests leave the key absent; leave it that way for later spec files
  afterEach(async () => {
    await nextTick()
    localStorage.removeItem('npmx-settings')
  })

  it('defaults every security source to enabled', async () => {
    const { useSettings } = await import('~/composables/useSettings')
    const { settings } = useSettings()
    expect(settings.value.securitySources).toEqual({ osv: true, socket: true })
  })

  it('treats Socket as unavailable when the deployment has no key', async () => {
    const { useSecuritySources } = await import('~/composables/useSettings')
    const { sourceAvailability, effectiveSources } = useSecuritySources()

    // test runtime config has no socketConfigured flag set
    expect(sourceAvailability.value.socket).toBe(false)
    expect(effectiveSources.value.socket).toBe(false)
    expect(sourceAvailability.value.osv).toBe(true)
  })

  describe('useSecuritySources composable', () => {
    it('setSourceEnabled updates the stored preference', async () => {
      const { useSettings, useSecuritySources } = await import('~/composables/useSettings')
      const { settings } = useSettings()
      const { setSourceEnabled } = useSecuritySources()

      setSourceEnabled('osv', false)
      expect(settings.value.securitySources.osv).toBe(false)

      setSourceEnabled('osv', true)
      expect(settings.value.securitySources.osv).toBe(true)
    })

    it('returns defaults before mount (SSR/hydration safety)', async () => {
      const { useSettings, useSecuritySources } = await import('~/composables/useSettings')
      const { settings } = useSettings()
      const { enabledSources, anySourceEnabled } = useSecuritySources()

      // Outside a mounted component, the useMounted() guard keeps the
      // defaults so the first client render matches the server render
      settings.value.securitySources.osv = false
      expect(enabledSources.value.osv).toBe(true)
      expect(anySourceEnabled.value).toBe(true)
    })

    it('reflects preference changes once mounted', async () => {
      const { mountSuspended } = await import('@nuxt/test-utils/runtime')
      const { defineComponent } = await import('vue')
      const { useSettings, useSecuritySources } = await import('~/composables/useSettings')

      const wrapper = await mountSuspended(
        defineComponent({
          setup() {
            const { anySourceEnabled } = useSecuritySources()
            return { anySourceEnabled }
          },
          template: '<div>{{ anySourceEnabled }}</div>',
        }),
      )

      const { settings } = useSettings()

      settings.value.securitySources.osv = true
      await nextTick()
      expect(wrapper.text()).toBe('true')

      settings.value.securitySources.osv = false
      await nextTick()
      expect(wrapper.text()).toBe('false')
    })
  })
})
