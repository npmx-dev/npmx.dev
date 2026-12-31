// @unocss-include
import type { CommandPaletteCommand, CommandPaletteView } from '~/types/command-palette'
import {
  DISCORD_BUILDERS_URL,
  DISCORD_COMMUNITY_URL,
  NPMX_DOCS_SITE,
} from '#shared/utils/constants'

type CommandPaletteSubview = Exclude<CommandPaletteView, 'root'>

interface CommandPaletteViewDefinition {
  commands: CommandPaletteCommand[]
  placeholder: string
  rootSearchCommands?: CommandPaletteCommand[]
  subtitle: string
}

function addSearchKeyword(keywords: Set<string>, keyword: string | null) {
  if (!keyword) return

  const trimmedValue = keyword.trim()
  if (!trimmedValue) return

  keywords.add(trimmedValue)
}

function getLocaleDisplayName(displayLocale: string, code: string) {
  try {
    return new Intl.DisplayNames([displayLocale], { type: 'language' }).of(code) ?? null
  } catch {
    return null
  }
}

function getLocaleSearchKeywords(
  code: string,
  label: string,
  activeLocale: string,
  t: ReturnType<typeof useI18n>['t'],
) {
  const keywords = new Set<string>()
  const baseCode = code.split('-')[0] ?? code

  addSearchKeyword(keywords, code)
  addSearchKeyword(keywords, baseCode)
  addSearchKeyword(keywords, label)
  addSearchKeyword(keywords, t('settings.language'))

  addSearchKeyword(keywords, getLocaleDisplayName(activeLocale, code))
  addSearchKeyword(keywords, getLocaleDisplayName('en', code))
  addSearchKeyword(keywords, getLocaleDisplayName(code, code))

  if (code !== baseCode) addSearchKeyword(keywords, getLocaleDisplayName(activeLocale, baseCode))
  if (code !== baseCode) addSearchKeyword(keywords, getLocaleDisplayName('en', baseCode))
  if (code !== baseCode) addSearchKeyword(keywords, getLocaleDisplayName(baseCode, baseCode))

  return [...keywords]
}

function activeLabel(isCurrentRoute: boolean, label: string) {
  return isCurrentRoute ? label : null
}

function withRootSearchLabel(command: CommandPaletteCommand, label: string): CommandPaletteCommand {
  return {
    ...command,
    id: `root-${command.id}`,
    label,
  }
}

export function useCommandPaletteGlobalCommands() {
  const { locale, locales, setLocale, t } = useI18n()
  const route = useRoute()
  const colorMode = useColorMode()
  const { accentColors, selectedAccentColor, setAccentColor } = useAccentColor()
  const { backgroundThemes, selectedBackgroundTheme, setBackgroundTheme } = useBackgroundTheme()
  const { foregroundThemes, selectedForegroundTheme, setForegroundTheme } = useForegroundTheme()
  const connectorModal = useModal('connector-modal')
  const authModal = useModal('auth-modal')
  const keyboardShortcutsModal = useModal('keyboard-shortcuts-modal')
  const { settings } = useSettings()
  const { isConnected: isNpmConnected, npmUser, disconnect: disconnectNpm } = useConnector()
  const { user: atprotoUser, logout } = useAtproto()
  const { announce, close, setView, isOpen, query } = useCommandPalette()
  const { collections: ownCollections, load: loadOwnCollections } = useOwnCollections()
  const collectionTitle = useCollectionTitle()
  // Refetched once per open, on the first query, so collections made or renamed elsewhere show up
  // without a PDS request every time the palette opens
  let loadedThisOpen = false
  watch([isOpen, query, () => atprotoUser.value?.did], ([open, text, did]) => {
    if (!open) loadedThisOpen = false
    if (!open || loadedThisOpen || !did || !text.trim()) return
    loadedThisOpen = true
    void loadOwnCollections({ force: true })
  })

  function closeThen(run: () => void | Promise<void>) {
    return async () => {
      close()
      await run()
    }
  }

  function runThenAnnounce(run: () => void | Promise<void>, getMessage: () => string) {
    return async () => {
      await run()
      close()
      announce(getMessage())
    }
  }

  const currentLocaleLabel = computed(() => {
    const current = locales.value.find(entry =>
      typeof entry === 'string' ? entry === locale.value : entry.code === locale.value,
    )

    if (!current) return locale.value
    return typeof current === 'string' ? current : (current.name ?? current.code)
  })
  const currentAccentColorLabel = computed(() => {
    const id = selectedAccentColor.value
    if (!id) return t('settings.accent_colors.neutral')
    const color = accentColors.value.find(c => c.id === id)
    return color?.label ?? id
  })
  const currentAccentColorPreview = computed(() => {
    const id = selectedAccentColor.value
    if (!id) return null
    return accentColors.value.find(c => c.id === id)?.value ?? null
  })
  const currentBackgroundThemeLabel = computed(() => {
    const id = selectedBackgroundTheme.value
    if (!id) return t('settings.background_themes.neutral')
    return backgroundThemes.value.find(theme => theme.id === id)?.label ?? id
  })
  const currentBackgroundThemePreview = computed(() => {
    const id = selectedBackgroundTheme.value
    if (!id) return null
    return backgroundThemes.value.find(theme => theme.id === id)?.value ?? null
  })
  const currentForegroundThemeLabel = computed(() => {
    const id = selectedForegroundTheme.value
    if (!id) return t('settings.foreground_themes.standard')
    return foregroundThemes.value.find(theme => theme.id === id)?.label ?? id
  })
  const currentForegroundThemePreview = computed(() => {
    const id = selectedForegroundTheme.value
    if (!id) return null
    return foregroundThemes.value.find(theme => theme.id === id)?.value ?? null
  })
  const localeCommands = computed<CommandPaletteCommand[]>(() =>
    locales.value.map(entry => {
      const code = typeof entry === 'string' ? entry : entry.code
      const label = typeof entry === 'string' ? entry : (entry.name ?? entry.code)

      return {
        id: `locale:${code}`,
        group: 'language' as const,
        label,
        keywords: getLocaleSearchKeywords(code, label, locale.value, t),
        iconClass: 'i-lucide:languages',
        active: code === locale.value,
        activeLabel: code === locale.value ? t('command_palette.current') : null,
        action: runThenAnnounce(
          async () => {
            // TODO(serhalp): Extract a shared composable that wraps setLocale to always persist to settings
            settings.value.selectedLocale = code
            await setLocale(code)
          },
          () =>
            t('command_palette.announcements.language_changed', {
              language: label,
            }),
        ),
      }
    }),
  )
  const accentColorCommands = computed<CommandPaletteCommand[]>(() => {
    const activeId = selectedAccentColor.value

    return accentColors.value.map(color => ({
      id: `accent-color:${color.id}`,
      group: 'settings' as const,
      label: color.id === 'neutral' ? t('settings.clear_accent') : color.label,
      keywords: [color.label, color.id, t('settings.accent_colors.label'), t('settings.theme')],
      iconClass: 'i-lucide:palette',
      previewColor: color.value,
      active: color.id === 'neutral' ? !activeId : color.id === activeId,
      activeLabel: (color.id === 'neutral' ? !activeId : color.id === activeId)
        ? t('command_palette.current')
        : null,
      action: runThenAnnounce(
        () => {
          setAccentColor(color.id === 'neutral' ? null : color.id)
        },
        () =>
          t('command_palette.announcements.accent_color_changed', {
            color: color.id === 'neutral' ? t('settings.clear_accent') : color.label,
          }),
      ),
    }))
  })
  const backgroundThemeCommands = computed<CommandPaletteCommand[]>(() => {
    const activeId = selectedBackgroundTheme.value

    return backgroundThemes.value.map(theme => ({
      id: `background-theme:${theme.id}`,
      group: 'settings' as const,
      label: theme.label,
      keywords: [theme.label, theme.id, t('settings.background_themes.label'), t('settings.theme')],
      iconClass: 'i-lucide:swatch-book',
      previewColor: theme.value,
      active: theme.id === 'neutral' ? !activeId : theme.id === activeId,
      activeLabel: (theme.id === 'neutral' ? !activeId : theme.id === activeId)
        ? t('command_palette.current')
        : null,
      action: runThenAnnounce(
        () => {
          setBackgroundTheme(theme.id)
        },
        () =>
          t('command_palette.announcements.background_theme_changed', {
            theme: theme.label,
          }),
      ),
    }))
  })

  const foregroundThemeCommands = computed<CommandPaletteCommand[]>(() => {
    const activeId = selectedForegroundTheme.value

    return foregroundThemes.value.map(theme => ({
      id: `foreground-theme:${theme.id}`,
      group: 'settings' as const,
      label: theme.label,
      keywords: [theme.label, theme.id, t('settings.foreground_themes.label'), t('settings.theme')],
      iconClass: 'i-lucide:swatch-book',
      previewColor: theme.value,
      active: theme.id === 'standard' ? !activeId : theme.id === activeId,
      activeLabel: (theme.id === 'standard' ? !activeId : theme.id === activeId)
        ? t('command_palette.current')
        : null,
      action: runThenAnnounce(
        () => {
          setForegroundTheme(theme.id)
        },
        () =>
          t('command_palette.announcements.foreground_theme_changed', {
            theme: theme.label,
          }),
      ),
    }))
  })

  const globalCommands = computed<CommandPaletteCommand[]>(() => {
    const items: CommandPaletteCommand[] = [
      {
        id: 'search',
        group: 'navigation',
        label: t('command_palette.actions.search'),
        keywords: [t('search.title_packages'), t('search.label')],
        iconClass: 'i-lucide:search',
        active: route.name === 'search',
        activeLabel: activeLabel(route.name === 'search', t('command_palette.here')),
        to: { name: 'search' },
      },
      {
        id: 'keyboard-shortcuts',
        group: 'help',
        label: t('command_palette.actions.keyboard_shortcuts'),
        keywords: [t('footer.keyboard_shortcuts'), t('shortcuts.show_kbd_hints')],
        iconClass: 'i-lucide:command',
        action: closeThen(() => {
          keyboardShortcutsModal.open()
        }),
      },
      {
        id: 'language',
        group: 'settings',
        label: t('settings.language'),
        keywords: [t('settings.sections.language'), currentLocaleLabel.value, locale.value],
        iconClass: 'i-lucide:languages',
        badge: currentLocaleLabel.value,
        action: async () => {
          setView('languages')
        },
      },
      {
        id: 'relative-dates',
        group: 'settings',
        label: t('settings.relative_dates'),
        keywords: [t('settings.sections.display'), t('package.stats.published')],
        iconClass: 'i-lucide:calendar-days',
        badge: settings.value.relativeDates
          ? t('command_palette.state.on')
          : t('command_palette.state.off'),
        action: runThenAnnounce(
          () => {
            settings.value.relativeDates = !settings.value.relativeDates
          },
          () =>
            settings.value.relativeDates
              ? t('command_palette.announcements.relative_dates_on')
              : t('command_palette.announcements.relative_dates_off'),
        ),
      },
      {
        id: 'home',
        group: 'navigation',
        label: t('command_palette.navigation.home'),
        keywords: [t('header.home')],
        iconClass: 'i-lucide:house',
        active: route.name === 'index',
        activeLabel: activeLabel(route.name === 'index', t('command_palette.here')),
        to: { name: 'index' },
      },
      {
        id: 'compare',
        group: 'navigation',
        label: t('nav.compare'),
        keywords: [t('shortcuts.compare')],
        iconClass: 'i-lucide:git-compare',
        active: route.name === 'compare',
        activeLabel: activeLabel(route.name === 'compare', t('command_palette.here')),
        to: { name: 'compare' },
      },
      {
        id: 'tools',
        group: 'navigation',
        label: t('nav.tools'),
        keywords: [t('footer.tools'), t('shortcuts.deps_stats')],
        iconClass: 'i-lucide:wrench',
        active: route.name === 'tools' || route.name === 'tools-deps-stats',
        activeLabel: activeLabel(
          route.name === 'tools' || route.name === 'tools-deps-stats',
          t('command_palette.here'),
        ),
        to: { name: 'tools' },
      },
      {
        id: 'deps-stats',
        group: 'navigation',
        label: t('tools.deps_stats.name'),
        keywords: [t('shortcuts.deps_stats'), 'package.json', 'deps'],
        iconClass: 'i-lucide:file-json',
        active: route.name === 'tools-deps-stats',
        activeLabel: activeLabel(route.name === 'tools-deps-stats', t('command_palette.here')),
        to: { name: 'tools-deps-stats' },
      },
      {
        id: 'collections',
        group: 'navigation',
        label: t('nav.collections'),
        keywords: [t('collections.title'), t('collections.tagline')],
        iconClass: 'i-lucide:library',
        active: route.name === 'collections',
        activeLabel: activeLabel(route.name === 'collections', t('command_palette.here')),
        to: { name: 'collections' },
      },
      {
        id: 'collections-new',
        group: 'navigation',
        label: t('collections.new'),
        keywords: [t('collections.title')],
        iconClass: 'i-lucide:plus',
        active: route.name === 'collections-new',
        activeLabel: activeLabel(route.name === 'collections-new', t('command_palette.here')),
        to: { name: 'collections-new' },
      },
      {
        id: 'settings',
        group: 'navigation',
        label: t('nav.settings'),
        keywords: [t('shortcuts.settings')],
        iconClass: 'i-lucide:settings',
        active: route.name === 'settings',
        activeLabel: activeLabel(route.name === 'settings', t('command_palette.here')),
        to: { name: 'settings' },
      },
      {
        id: 'about',
        group: 'npmx',
        label: t('footer.about'),
        keywords: [t('footer.about')],
        iconClass: 'i-lucide:info',
        active: route.name === 'about',
        activeLabel: activeLabel(route.name === 'about', t('command_palette.here')),
        to: { name: 'about' },
      },
      {
        id: 'blog',
        group: 'npmx',
        label: t('footer.blog'),
        keywords: [t('blog.title')],
        iconClass: 'i-lucide:notebook-pen',
        active: `${route.name ?? ''}`.startsWith('blog'),
        activeLabel: activeLabel(
          `${route.name ?? ''}`.startsWith('blog'),
          t('command_palette.here'),
        ),
        to: { name: 'blog' },
      },
      {
        id: 'noodles',
        group: 'npmx',
        label: t('noodles.title'),
        keywords: [t('noodles.latest'), t('noodles.what_is')],
        iconClass: 'i-lucide:soup',
        active: route.name === 'noodles' || `${route.name ?? ''}`.startsWith('noodles-'),
        activeLabel: activeLabel(
          route.name === 'noodles' || `${route.name ?? ''}`.startsWith('noodles-'),
          t('command_palette.here'),
        ),
        to: { name: 'noodles' },
      },
      {
        id: 'sponsors',
        group: 'npmx',
        label: t('sponsors_page.title'),
        keywords: [t('sponsors_page.title')],
        iconClass: 'i-lucide:heart',
        active: route.name === 'sponsors',
        activeLabel: activeLabel(route.name === 'sponsors', t('command_palette.here')),
        to: { name: 'sponsors' },
      },
      {
        id: 'brand',
        group: 'npmx',
        label: t('footer.brand'),
        keywords: [t('footer.brand')],
        iconClass: 'i-lucide:palette',
        active: route.name === 'brand',
        activeLabel: activeLabel(route.name === 'brand', t('command_palette.here')),
        to: { name: 'brand' },
      },
      {
        id: 'privacy',
        group: 'npmx',
        label: t('privacy_policy.title'),
        keywords: [t('privacy_policy.title')],
        iconClass: 'i-lucide:shield-check',
        active: route.name === 'privacy',
        activeLabel: activeLabel(route.name === 'privacy', t('command_palette.here')),
        to: { name: 'privacy' },
      },
      {
        id: 'accessibility',
        group: 'npmx',
        label: t('a11y.title'),
        keywords: [t('a11y.footer_title')],
        iconClass: 'i-custom:a11y',
        active: route.name === 'accessibility',
        activeLabel: activeLabel(route.name === 'accessibility', t('command_palette.here')),
        to: { name: 'accessibility' },
      },
      {
        id: 'npm-connection',
        group: 'connections',
        label:
          isNpmConnected.value && npmUser.value
            ? t('command_palette.connections.npm_connected', { username: npmUser.value })
            : t('command_palette.connections.npm_connect'),
        keywords: [t('account_menu.npm_cli')],
        iconClass: 'i-lucide:terminal',
        badge: isNpmConnected.value ? t('command_palette.connected') : null,
        action: closeThen(() => {
          connectorModal.open()
        }),
      },
      {
        id: 'atproto-connection',
        group: 'connections',
        label: atprotoUser.value?.handle
          ? t('command_palette.connections.atmosphere_connected', {
              handle: atprotoUser.value.handle,
            })
          : t('command_palette.connections.atmosphere_connect'),
        keywords: [t('account_menu.atmosphere')],
        iconClass: 'i-lucide:at-sign',
        badge: atprotoUser.value ? t('command_palette.connected') : null,
        action: closeThen(() => {
          authModal.open()
        }),
      },
      {
        id: 'help-docs-link',
        group: 'help',
        label: t('footer.docs'),
        keywords: [t('footer.docs')],
        iconClass: 'i-lucide:file-text',
        href: NPMX_DOCS_SITE,
      },
      {
        id: 'chat-link',
        group: 'help',
        label: t('footer.chat'),
        keywords: [t('footer.chat')],
        iconClass: 'i-lucide:message-circle',
        href: DISCORD_COMMUNITY_URL,
      },
      {
        id: 'docs-link',
        group: 'npmx',
        label: t('footer.docs'),
        keywords: [t('footer.docs')],
        iconClass: 'i-lucide:file-text',
        href: NPMX_DOCS_SITE,
      },
      {
        id: 'npmx-chat-link',
        group: 'npmx',
        label: t('footer.chat'),
        keywords: [t('footer.chat')],
        iconClass: 'i-lucide:message-circle',
        href: DISCORD_COMMUNITY_URL,
      },
      {
        id: 'builders-chat-link',
        group: 'npmx',
        label: t('footer.builders_chat'),
        keywords: [t('footer.builders_chat')],
        iconClass: 'i-lucide:message-circle',
        href: DISCORD_BUILDERS_URL,
      },
      {
        id: 'source-link',
        group: 'npmx',
        label: t('footer.source'),
        keywords: [t('footer.source')],
        iconClass: 'i-simple-icons:github',
        href: 'https://repo.npmx.dev',
      },
      {
        id: 'social-link',
        group: 'npmx',
        label: t('footer.social'),
        keywords: [t('footer.social')],
        iconClass: 'i-simple-icons:bluesky',
        href: 'https://social.npmx.dev',
      },
      {
        id: 'theme-system',
        group: 'settings',
        label: t('command_palette.theme.system'),
        keywords: [t('settings.theme_system'), t('settings.theme')],
        iconClass: 'i-lucide:monitor',
        active: colorMode.preference === 'system',
        action: runThenAnnounce(
          () => {
            colorMode.preference = 'system'
          },
          () =>
            t('command_palette.announcements.theme_changed', {
              theme: t('settings.theme_system'),
            }),
        ),
      },
      {
        id: 'theme-light',
        group: 'settings',
        label: t('command_palette.theme.light'),
        keywords: [t('settings.theme_light'), t('settings.theme')],
        iconClass: 'i-lucide:sun',
        active: colorMode.preference === 'light',
        action: runThenAnnounce(
          () => {
            colorMode.preference = 'light'
          },
          () =>
            t('command_palette.announcements.theme_changed', {
              theme: t('settings.theme_light'),
            }),
        ),
      },
      {
        id: 'theme-dark',
        group: 'settings',
        label: t('command_palette.theme.dark'),
        keywords: [t('settings.theme_dark'), t('settings.theme')],
        iconClass: 'i-lucide:moon',
        active: colorMode.preference === 'dark',
        action: runThenAnnounce(
          () => {
            colorMode.preference = 'dark'
          },
          () =>
            t('command_palette.announcements.theme_changed', {
              theme: t('settings.theme_dark'),
            }),
        ),
      },
      {
        id: 'accent-colors',
        group: 'settings',
        label: t('settings.accent_colors.label'),
        keywords: [
          t('settings.accent_colors.label'),
          currentAccentColorLabel.value,
          t('settings.theme'),
        ],
        iconClass: 'i-lucide:palette',
        badge: currentAccentColorLabel.value,
        previewColor: currentAccentColorPreview.value,
        action: async () => {
          setView('accent-colors')
        },
      },
      {
        id: 'background-themes',
        group: 'settings',
        label: t('settings.background_themes.label'),
        keywords: [
          t('settings.background_themes.label'),
          currentBackgroundThemeLabel.value,
          t('settings.theme'),
        ],
        iconClass: 'i-lucide:swatch-book',
        badge: currentBackgroundThemeLabel.value,
        previewColor: currentBackgroundThemePreview.value,
        action: async () => {
          setView('background-themes')
        },
      },
      {
        id: 'foreground-themes',
        group: 'settings',
        label: t('settings.foreground_themes.label'),
        keywords: [
          t('settings.foreground_themes.label'),
          currentForegroundThemeLabel.value,
          t('settings.theme'),
        ],
        iconClass: 'i-lucide:swatch-book',
        badge: currentForegroundThemeLabel.value,
        previewColor: currentForegroundThemePreview.value,
        action: async () => {
          setView('foreground-themes')
        },
      },
    ]

    const npmUsername = npmUser.value
    if (isNpmConnected.value && npmUsername) {
      items.push(
        {
          id: 'npm-disconnect',
          group: 'connections',
          label: t('command_palette.connections.npm_disconnect'),
          keywords: [
            npmUsername,
            t('command_palette.connections.npm_connected', { username: npmUsername }),
          ],
          iconClass: 'i-lucide:plug-zap',
          action: runThenAnnounce(
            () => {
              disconnectNpm()
            },
            () => t('command_palette.announcements.npm_disconnected'),
          ),
        },
        {
          id: 'my-packages',
          group: 'navigation',
          label: t('command_palette.navigation.packages', { username: npmUsername }),
          keywords: [npmUsername, t('header.packages')],
          iconClass: 'i-lucide:boxes',
          active: route.name === '~username' && route.params.username?.toString() === npmUsername,
          activeLabel: activeLabel(
            route.name === '~username' && route.params.username?.toString() === npmUsername,
            t('command_palette.here'),
          ),
          to: {
            name: '~username',
            params: {
              username: npmUsername,
            },
          },
        },
        {
          id: 'my-orgs',
          group: 'navigation',
          label: t('command_palette.navigation.orgs', { username: npmUsername }),
          keywords: [npmUsername, t('header.orgs')],
          iconClass: 'i-lucide:users',
          active:
            route.name === '~username-orgs' && route.params.username?.toString() === npmUsername,
          activeLabel: activeLabel(
            route.name === '~username-orgs' && route.params.username?.toString() === npmUsername,
            t('command_palette.here'),
          ),
          to: {
            name: '~username-orgs',
            params: {
              username: npmUsername,
            },
          },
        },
      )
    }

    const atprotoProfile = atprotoUser.value
    // The route may name the owner by handle or DID
    const isCurrentCollection = (rkey: string) => {
      if (route.name !== 'collections-identifier-rkey') return false
      const params = route.params as { identifier?: string; rkey?: string }
      return (
        params.rkey === rkey &&
        (params.identifier === atprotoProfile?.handle || params.identifier === atprotoProfile?.did)
      )
    }
    if (atprotoProfile != null) {
      items.push(
        {
          id: 'atproto-disconnect',
          group: 'connections',
          label: t('command_palette.connections.atmosphere_disconnect'),
          keywords: [
            atprotoProfile.handle,
            t('command_palette.connections.atmosphere_connected', {
              handle: atprotoProfile.handle,
            }),
          ],
          iconClass: 'i-lucide:log-out',
          action: runThenAnnounce(
            async () => {
              await logout()
            },
            () => t('command_palette.announcements.atmosphere_disconnected'),
          ),
        },
        {
          id: 'my-profile',
          group: 'navigation',
          label: t('command_palette.navigation.profile', { handle: atprotoProfile.handle }),
          keywords: [atprotoProfile.handle, t('account_menu.atmosphere')],
          iconClass: 'i-lucide:user',
          active:
            route.name === 'profile-identity' &&
            route.params.identity?.toString() === atprotoProfile.handle,
          activeLabel: activeLabel(
            route.name === 'profile-identity' &&
              route.params.identity?.toString() === atprotoProfile.handle,
            t('command_palette.here'),
          ),
          to: {
            name: 'profile-identity',
            params: {
              identity: atprotoProfile.handle,
            },
          },
        },
      )
    }

    // Only while searching, so a long list doesn't bury everything else
    if (atprotoProfile != null && query.value.trim()) {
      items.push(
        ...(ownCollections.value ?? []).map((collection): CommandPaletteCommand => ({
          id: `collection:${collection.uri}`,
          group: 'collections',
          label: collectionTitle(collection),
          keywords: collection.description ? [collection.description] : [],
          iconClass: 'i-lucide:library',
          active: isCurrentCollection(collection.rkey),
          activeLabel: activeLabel(isCurrentCollection(collection.rkey), t('command_palette.here')),
          to: {
            name: 'collections-identifier-rkey',
            params: { identifier: atprotoProfile.handle, rkey: collection.rkey },
          },
        })),
      )
    }

    return items
  })

  const viewDefinitions = computed<Record<CommandPaletteSubview, CommandPaletteViewDefinition>>(
    () => ({
      'languages': {
        commands: [
          ...localeCommands.value,
          {
            id: 'language-help-translate',
            group: 'links',
            label: t('command_palette.actions.help_translate'),
            keywords: [t('settings.help_translate'), t('settings.language')],
            iconClass: 'i-lucide:languages',
            href: 'https://i18n.npmx.dev/',
          },
        ],
        placeholder: t('settings.language'),
        rootSearchCommands: localeCommands.value.map(command =>
          withRootSearchLabel(command, `${t('settings.language')}: ${command.label}`),
        ),
        subtitle: t('command_palette.subtitle_languages'),
      },
      'accent-colors': {
        commands: accentColorCommands.value,
        placeholder: t('settings.accent_colors.label'),
        subtitle: t('settings.accent_colors.label'),
      },
      'background-themes': {
        commands: backgroundThemeCommands.value,
        placeholder: t('settings.background_themes.label'),
        subtitle: t('settings.background_themes.label'),
      },
      'foreground-themes': {
        commands: foregroundThemeCommands.value,
        placeholder: t('settings.foreground_themes.label'),
        subtitle: t('settings.foreground_themes.label'),
      },
    }),
  )

  return {
    globalCommands,
    viewDefinitions,
  }
}
