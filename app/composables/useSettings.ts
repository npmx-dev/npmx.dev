import type { LocaleObject } from '@nuxtjs/i18n'
import type { RemovableRef } from '@vueuse/core'
import type { SecuritySourceId } from '#shared/types/dependency-analysis'
import { useLocalStorage, useMounted } from '@vueuse/core'
import { isEqual } from 'ohash'
import { ACCENT_COLORS, type AccentColorId } from '#shared/utils/constants'
import { BACKGROUND_THEMES, FOREGROUND_THEMES } from '#shared/utils/constants'

type BackgroundThemeId = keyof typeof BACKGROUND_THEMES
type ForegroundThemeId = keyof typeof FOREGROUND_THEMES

/** Available search providers */
export type SearchProvider = 'npm' | 'algolia'

/**
 * Application settings stored in localStorage
 */
export interface AppSettings {
  /** Display dates as relative (e.g., "3 days ago") instead of absolute */
  relativeDates: boolean
  /** Include @types/* package in install command for packages without built-in types */
  includeTypesInInstall: boolean
  /** Accent color theme */
  accentColorId: AccentColorId | null
  /** Preferred background shade */
  preferredBackgroundTheme: BackgroundThemeId | null
  /** Preferred foreground shade */
  preferredForegroundTheme: ForegroundThemeId | null
  /** Hide platform-specific packages (e.g., @scope/pkg-linux-x64) from search results */
  hidePlatformPackages: boolean
  /** Enable weekly download graph pulse looping animation */
  enableGraphPulseLooping: boolean
  /** User-selected locale */
  selectedLocale: LocaleObject['code'] | null
  /** Search provider for package search */
  searchProvider: SearchProvider
  /** Enabled security data sources for vulnerability/security display */
  securitySources: Record<SecuritySourceId, boolean>
  /** Show search results as you type */
  instantSearch: boolean
  /** Enable/disable keyboard shortcuts */
  keyboardShortcuts: boolean
  /** Enable/disable auto scrolling to requested version at package changelog */
  changelogAutoScroll: boolean
  /** Keep the additional install commands panel expanded */
  installCommandsExpanded: boolean
  /** Connector preferences */
  connector: {
    /** Automatically open the web auth page in the browser */
    autoOpenURL: boolean
  }
  codeContainerFull: boolean
  /** Enable/disable ligatures in code */
  codeLigatures: boolean
  sidebar: {
    collapsed: string[]
  }
  chartFilter: {
    averageWindow: number
    smoothingTau: number
    anomaliesFixed: boolean
    predictionPoints: number
  }
  timelineChart: {
    isZeroBased: boolean
    showZoom: boolean
  }
  versionDistributionChart: {
    isOrderedByDownloads: boolean
  }
}

const DEFAULT_SETTINGS: AppSettings = {
  relativeDates: false,
  includeTypesInInstall: true,
  accentColorId: null,
  hidePlatformPackages: true,
  enableGraphPulseLooping: false,
  selectedLocale: null,
  preferredBackgroundTheme: null,
  preferredForegroundTheme: null,
  searchProvider: import.meta.test ? 'npm' : 'algolia',
  securitySources: {
    osv: true,
    socket: true,
  },
  instantSearch: true,
  keyboardShortcuts: true,
  changelogAutoScroll: true,
  installCommandsExpanded: false,
  connector: {
    autoOpenURL: false,
  },
  codeContainerFull: false,
  codeLigatures: false,
  sidebar: {
    collapsed: [],
  },
  chartFilter: {
    averageWindow: 0,
    smoothingTau: 0,
    anomaliesFixed: true,
    predictionPoints: 4,
  },
  timelineChart: {
    isZeroBased: false,
    showZoom: false,
  },
  versionDistributionChart: {
    isOrderedByDownloads: false,
  },
}

const STORAGE_KEY = 'npmx-settings'

/**
 * Stable pre-mount value for useSecuritySources(): before hydration the
 * useMounted() guard returns this instead of the stored settings, so the
 * first client render matches the server render. Frozen so this shared
 * fallback can't be mutated by a consumer.
 */
const DEFAULT_SECURITY_SOURCES: Readonly<Record<SecuritySourceId, boolean>> = Object.freeze({
  osv: true,
  socket: true,
})

// Shared settings instance (singleton per app)
let settingsRef: RemovableRef<AppSettings> | null = null

/**
 * Composable for managing application settings with localStorage persistence.
 * Settings are shared across all components that use this composable.
 */
export function useSettings() {
  if (!settingsRef) {
    // Clone so that changing settings never mutates DEFAULT_SETTINGS
    settingsRef = useLocalStorage<AppSettings>(STORAGE_KEY, structuredClone(DEFAULT_SETTINGS), {
      mergeDefaults: true,
    })
  }

  return {
    settings: settingsRef,
    resetSettings,
    areSettingsDefault,
    resetChartFilter,
    areChartFilterDefault,
  }
}

/**
 * Whether chart data correction settings match their defaults.
 */
function areChartFilterDefault() {
  if (!settingsRef) return true

  return isEqual(settingsRef.value.chartFilter, DEFAULT_SETTINGS.chartFilter)
}

/**
 * Restore chart data correction settings to their defaults.
 */
function resetChartFilter() {
  if (!settingsRef) return

  settingsRef.value.chartFilter = structuredClone(DEFAULT_SETTINGS.chartFilter)
}

/**
 * Whether all settings match their defaults, ignoring the selected language.
 */
function areSettingsDefault() {
  if (!settingsRef) return true

  return isEqual({ ...settingsRef.value, selectedLocale: null }, DEFAULT_SETTINGS)
}

/**
 * Restore all settings to their defaults, keeping the selected language.
 */
function resetSettings() {
  if (!settingsRef) return

  settingsRef.value = {
    ...structuredClone(DEFAULT_SETTINGS),
    selectedLocale: settingsRef.value.selectedLocale,
  }

  if (import.meta.client) {
    document.documentElement.style.removeProperty('--accent-color')
    document.documentElement.removeAttribute('data-bg-theme')
    document.documentElement.removeAttribute('data-fg-theme')
    document.documentElement.removeAttribute('data-collapsed')
  }
}

/**
 * Composable for accessing just the relative dates setting.
 * Useful for components that only need to read this specific setting.
 */
export function useRelativeDates() {
  const { settings } = useSettings()
  return computed(() => settings.value.relativeDates)
}

/**
 * Composable for accessing just the keyboard shortcuts setting.
 * Useful for components that only need to read this specific setting.
 */
export const useKeyboardShortcuts = createSharedComposable(function useKeyboardShortcuts() {
  const { settings } = useSettings()
  const enabled = computed(() => settings.value.keyboardShortcuts)

  if (import.meta.client) {
    watch(
      enabled,
      value => {
        if (value) {
          delete document.documentElement.dataset.kbdShortcuts
        } else {
          document.documentElement.dataset.kbdShortcuts = 'false'
        }
      },
      { immediate: true },
    )
  }

  return enabled
})

/**
 * Composable for managing accent color.
 */
export function useAccentColor() {
  const { settings } = useSettings()
  const colorMode = useColorMode()
  const { t } = useI18n()

  const accentColorLabels = computed<Record<AccentColorId, string>>(() => ({
    sky: t('settings.accent_colors.sky'),
    coral: t('settings.accent_colors.coral'),
    amber: t('settings.accent_colors.amber'),
    emerald: t('settings.accent_colors.emerald'),
    violet: t('settings.accent_colors.violet'),
    magenta: t('settings.accent_colors.magenta'),
    neutral: t('settings.clear_accent'),
  }))

  const accentColors = computed(() => {
    const isDark = colorMode.value === 'dark'
    const colors = isDark ? ACCENT_COLORS.dark : ACCENT_COLORS.light

    return Object.entries(colors).map(([id, value]) => ({
      id: id as AccentColorId,
      label: accentColorLabels.value[id as AccentColorId],
      value,
    }))
  })

  function setAccentColor(id: AccentColorId | null) {
    if (id) {
      document.documentElement.style.setProperty('--accent-color', `var(--swatch-${id})`)
    } else {
      document.documentElement.style.removeProperty('--accent-color')
    }
    settings.value.accentColorId = id
  }

  return {
    accentColors,
    selectedAccentColor: computed(() => settings.value.accentColorId),
    setAccentColor,
  }
}

/**
 * Composable for managing the search provider setting.
 */
export function useSearchProvider() {
  const route = useRoute()
  const { settings } = useSettings()
  const isMounted = useMounted()

  const searchProvider = computed({
    get: () => (isMounted.value ? settings.value.searchProvider : DEFAULT_SETTINGS.searchProvider),
    set: (value: SearchProvider) => {
      settings.value.searchProvider = value
    },
  })

  const searchProviderValue = computed(() => {
    const p = normalizeSearchParam(route.query.p)
    if (p === 'npm' || searchProvider.value === 'npm') return 'npm'
    return 'algolia'
  })

  const isAlgolia = computed(() => searchProviderValue.value === 'algolia')

  function toggle() {
    searchProvider.value = searchProvider.value === 'npm' ? 'algolia' : 'npm'
  }

  return {
    searchProvider,
    searchProviderValue,
    isAlgolia,
    toggle,
  }
}

/**
 * Composable for managing enabled security data sources (OSV, ...).
 *
 * `enabledSources` reflects the user's stored preference. `effectiveSources`
 * additionally accounts for sources that are unavailable on this deployment
 * (a checked-but-unavailable source is treated as off without mutating the
 * stored preference). All security UI should key off the effective values.
 */
export function useSecuritySources() {
  const { settings } = useSettings()
  const isMounted = useMounted()
  const runtimeConfig = useRuntimeConfig()

  const enabledSources = computed<Record<SecuritySourceId, boolean>>(() =>
    isMounted.value ? settings.value.securitySources : DEFAULT_SECURITY_SOURCES,
  )

  // Whether each source can deliver data on this deployment. Socket requires
  // a server-side API key; without one the checkbox renders as unavailable.
  const sourceAvailability = computed<Record<SecuritySourceId, boolean>>(() => ({
    osv: true,
    socket: !!runtimeConfig.public.socketConfigured,
  }))

  const effectiveSources = computed<Record<SecuritySourceId, boolean>>(() => {
    const result = {} as Record<SecuritySourceId, boolean>
    for (const source of SECURITY_SOURCE_IDS) {
      // a source newly added to SECURITY_SOURCE_IDS is absent from an existing
      // visitor's persisted (shallow-merged) settings, so fall back to its default
      result[source] =
        (enabledSources.value[source] ?? DEFAULT_SECURITY_SOURCES[source]) &&
        sourceAvailability.value[source]
    }
    return result
  })

  const anySourceEnabled = computed(() =>
    Object.values(effectiveSources.value).some(enabled => enabled),
  )

  function setSourceEnabled(source: SecuritySourceId, enabled: boolean) {
    settings.value.securitySources[source] = enabled
  }

  return {
    enabledSources,
    sourceAvailability,
    effectiveSources,
    anySourceEnabled,
    setSourceEnabled,
  }
}

export function useBackgroundTheme() {
  const { t } = useI18n()

  const bgThemeLabels = computed<Record<BackgroundThemeId, string>>(() => ({
    neutral: t('settings.background_themes.neutral'),
    stone: t('settings.background_themes.stone'),
    zinc: t('settings.background_themes.zinc'),
    slate: t('settings.background_themes.slate'),
    black: t('settings.background_themes.black'),
  }))

  const backgroundThemes = computed(() =>
    Object.entries(BACKGROUND_THEMES).map(([id, value]) => ({
      id: id as BackgroundThemeId,
      label: bgThemeLabels.value[id as BackgroundThemeId],
      value,
    })),
  )

  const { settings } = useSettings()

  function setBackgroundTheme(id: BackgroundThemeId | null) {
    if (id) {
      document.documentElement.dataset.bgTheme = id
    } else {
      document.documentElement.removeAttribute('data-bg-theme')
    }
    settings.value.preferredBackgroundTheme = id
  }

  return {
    backgroundThemes,
    selectedBackgroundTheme: computed(() => settings.value.preferredBackgroundTheme),
    setBackgroundTheme,
  }
}

export function useForegroundTheme() {
  const { t } = useI18n()

  const fgThemeLabels = computed<Record<ForegroundThemeId, string>>(() => ({
    muted: t('settings.foreground_themes.muted'),
    standard: t('settings.foreground_themes.standard'),
    contrast: t('settings.foreground_themes.contrast'),
  }))

  const foregroundThemes = computed(() =>
    Object.entries(FOREGROUND_THEMES).map(([id, value]) => ({
      id: id as ForegroundThemeId,
      label: fgThemeLabels.value[id as ForegroundThemeId],
      value,
    })),
  )

  const { settings } = useSettings()

  function setForegroundTheme(id: ForegroundThemeId | null) {
    if (id) {
      document.documentElement.dataset.fgTheme = id
    } else {
      document.documentElement.removeAttribute('data-fg-theme')
    }
    settings.value.preferredForegroundTheme = id
  }

  return {
    foregroundThemes,
    selectedForegroundTheme: computed(() => settings.value.preferredForegroundTheme),
    setForegroundTheme,
  }
}

export function useCodeContainer() {
  const { settings } = useSettings()

  const codeContainerFull = computed(() => settings.value.codeContainerFull)

  function toggleCodeContainer() {
    settings.value.codeContainerFull = !settings.value.codeContainerFull
  }

  return {
    codeContainerFull,
    toggleCodeContainer,
  }
}

export const useCodeLigatures = createSharedComposable(function useCodeLigatures() {
  const { settings } = useSettings()

  const codeLigatures = computed(() => settings.value.codeLigatures)

  if (import.meta.client) {
    // Sync the data attribute on root to the setting
    watch(
      codeLigatures,
      value => {
        if (value) {
          document.documentElement.dataset.codeLigatures = 'true'
        } else {
          delete document.documentElement.dataset.codeLigatures
        }
      },
      { immediate: true },
    )
  }

  function toggleCodeLigatures() {
    settings.value.codeLigatures = !settings.value.codeLigatures
  }

  return {
    codeLigatures,
    toggleCodeLigatures,
  }
})

export function useInstallCommandsExpanded() {
  const { settings } = useSettings()
  const installCommandsExpanded = computed(() => settings.value.installCommandsExpanded)

  function toggleInstallCommandsExpanded() {
    settings.value.installCommandsExpanded = !settings.value.installCommandsExpanded
  }

  return {
    installCommandsExpanded,
    toggleInstallCommandsExpanded,
  }
}
