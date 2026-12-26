<script setup lang="ts">
import type { LocaleObject } from '@nuxtjs/i18n'

const router = useRouter()
const { settings, resetSettings, areSettingsDefault, resetChartFilter, areChartFilterDefault } =
  useSettings()
const { locale, locales, setLocale: setNuxti18nLocale } = useI18n()
const colorMode = useColorMode()
const { currentLocaleStatus, isSourceLocale } = useI18nStatus()
const keyboardShortcutsEnabled = useKeyboardShortcuts()
const { toggleCodeLigatures } = useCodeLigatures()
const { anySourceEnabled, sourceAvailability, effectiveSources } = useSecuritySources()
const osvSwitchId = useId()
const socketSwitchId = useId()

// When Socket is unavailable on this deployment the toggle is disabled and
// reads as off (matching the header popover), without ever mutating the
// stored preference; when available it round-trips the stored value.
const socketEnabled = computed({
  get: () => effectiveSources.value.socket,
  set: value => {
    settings.value.securitySources.socket = value
  },
})

// Create a computed property to handle locale binding properly
const localeCodes = computed<LocaleObject['code'][]>(() =>
  locales.value.map(loc => loc.code as LocaleObject['code']),
)

function isLocaleCode(value: string): value is LocaleObject['code'] {
  return localeCodes.value.includes(value as LocaleObject['code'])
}

const currentLocale = computed<string>({
  get: () => locale.value as string,
  set: (newLocale: string) => {
    if (!newLocale || !isLocaleCode(newLocale)) return

    settings.value.selectedLocale = newLocale
    setNuxti18nLocale(newLocale)
  },
})

const isConfirmingReset = shallowRef(false)
const resetTriggerRef = useTemplateRef('resetTriggerRef')
const resetCancelRef = useTemplateRef('resetCancelRef')
const resetHeadingRef = useTemplateRef('resetHeadingRef')
const isMounted = useMounted()

// Settings come from localStorage, so only compare after mount to avoid a hydration mismatch
const isResetDisabled = computed(
  () => isMounted.value && colorMode.preference === 'system' && areSettingsDefault(),
)
const isChartFilterResetDisabled = computed(() => isMounted.value && areChartFilterDefault())

async function startResetConfirmation() {
  isConfirmingReset.value = true
  // The trigger button is replaced by the confirmation, so move focus into it
  await nextTick()
  resetCancelRef.value?.focus()
}

async function endResetConfirmation() {
  isConfirmingReset.value = false
  await nextTick()
  resetTriggerRef.value?.focus()
}

async function confirmResetSettings() {
  resetSettings()
  colorMode.preference = 'system'
  isConfirmingReset.value = false
  // The trigger is now disabled and can't take focus, so keep focus in the section
  await nextTick()
  resetHeadingRef.value?.focus()
}

// Escape to go back (but not when focused on form elements or modal is open)
onKeyStroke(
  e =>
    keyboardShortcutsEnabled.value &&
    isKeyWithoutModifiers(e, 'Escape') &&
    !isEditableElement(e.target) &&
    !document.documentElement.matches('html:has(:modal)'),
  e => {
    e.preventDefault()
    // Escape cancels a pending reset instead of leaving the page
    if (isConfirmingReset.value) {
      endResetConfirmation()
      return
    }
    router.back()
  },
  { dedupe: true },
)

useSeoMeta({
  title: () => `${$t('settings.title')} - npmx`,
  ogTitle: () => `${$t('settings.title')} - npmx`,
  description: () => $t('settings.meta_description'),
  ogDescription: () => $t('settings.meta_description'),
})

defineOgImage(
  'Page.takumi',
  {
    title: () => $t('settings.title'),
    description: () => $t('settings.meta_description'),
  },
  { alt: () => `${$t('settings.title')} - npmx` },
)
</script>

<template>
  <main class="container flex-1 py-12 sm:py-16 w-full">
    <article class="max-w-2xl mx-auto">
      <!-- Header -->
      <header class="mb-12">
        <div class="flex items-baseline justify-between gap-4 mb-4">
          <h1 class="font-mono text-3xl sm:text-4xl font-medium">
            {{ $t('settings.title') }}
          </h1>
          <BackButton />
        </div>
        <p class="text-fg-muted text-lg">
          {{ $t('settings.tagline') }}
        </p>
      </header>

      <!-- Settings sections -->
      <div class="space-y-8">
        <!-- APPEARANCE Section -->
        <section>
          <h2 class="text-xs text-fg-muted uppercase tracking-wider mb-4">
            {{ $t('settings.sections.appearance') }}
          </h2>
          <div class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6 space-y-6">
            <!-- Theme selector -->
            <div class="space-y-2">
              <label for="theme-select" class="block text-sm text-fg font-medium">
                {{ $t('settings.theme') }}
              </label>
              <SelectField
                id="theme-select"
                v-model="colorMode.preference"
                block
                size="sm"
                class="max-w-48"
                :items="[
                  { label: $t('settings.theme_system'), value: 'system' },
                  { label: $t('settings.theme_light'), value: 'light' },
                  { label: $t('settings.theme_dark'), value: 'dark' },
                ]"
              />
            </div>

            <!-- Accent colors -->
            <div class="space-y-3">
              <span class="block text-sm text-fg font-medium">
                {{ $t('settings.accent_colors.label') }}
              </span>
              <SettingsAccentColorPicker />
            </div>

            <!-- Background themes -->
            <div class="space-y-3">
              <span class="block text-sm text-fg font-medium">
                {{ $t('settings.background_themes.label') }}
              </span>
              <SettingsBgThemePicker />
            </div>

            <!-- Foreground themes -->
            <div class="space-y-3">
              <span class="block text-sm text-fg font-medium">
                {{ $t('settings.foreground_themes.label') }}
              </span>
              <SettingsFgThemePicker />
            </div>
          </div>
        </section>

        <!-- DISPLAY Section -->
        <section>
          <h2 class="text-xs text-fg-muted uppercase tracking-wider mb-4">
            {{ $t('settings.sections.display') }}
          </h2>
          <div class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6">
            <!-- Relative dates toggle -->
            <SettingsToggle
              :label="$t('settings.relative_dates')"
              v-model="settings.relativeDates"
            />

            <!-- Divider -->
            <div class="border-t border-border my-4" />

            <!-- Include @types in install toggle -->
            <SettingsToggle
              :label="$t('settings.include_types')"
              :description="$t('settings.include_types_description')"
              v-model="settings.includeTypesInInstall"
            />

            <!-- Divider -->
            <div class="border-t border-border my-4" />

            <!-- Hide platform-specific packages toggle -->
            <SettingsToggle
              :label="$t('settings.hide_platform_packages')"
              :description="$t('settings.hide_platform_packages_description')"
              v-model="settings.hidePlatformPackages"
            />

            <!-- Divider -->
            <div class="border-t border-border my-4" />

            <!-- Enable weekly download graph pulse looping animation -->
            <SettingsToggle
              :label="$t('settings.enable_graph_pulse_loop')"
              :description="$t('settings.enable_graph_pulse_loop_description')"
              v-model="settings.enableGraphPulseLooping"
            />

            <!-- Divider -->
            <div class="border-t border-border my-4" />

            <!-- Code ligatures toggle -->
            <SettingsToggle
              :label="$t('settings.enable_code_ligatures')"
              :modelValue="settings.codeLigatures"
              @update:modelValue="() => toggleCodeLigatures()"
            />

            <div class="border-t border-border my-4" />

            <!-- Enable auto scrolling to requested version at package changelog -->
            <SettingsToggle
              :label="$t('settings.enable_changelog_autoscroll')"
              :description="$t('settings.enable_changelog_autoscroll_description')"
              v-model="settings.changelogAutoScroll"
            />
          </div>
        </section>

        <!-- SEARCH FEATURES Section -->
        <section>
          <h2 class="text-xs text-fg-muted uppercase tracking-wider mb-4">
            {{ $t('settings.sections.search') }}
          </h2>
          <div class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6">
            <div class="space-y-2">
              <label for="search-provider-select" class="block text-sm text-fg font-medium">
                {{ $t('settings.data_source.label') }}
              </label>
              <p class="text-xs text-fg-muted mb-3">
                {{ $t('settings.data_source.description') }}
              </p>

              <ClientOnly>
                <SelectField
                  id="search-provider-select"
                  :items="[
                    { label: $t('settings.data_source.npm'), value: 'npm' },
                    { label: $t('settings.data_source.algolia'), value: 'algolia' },
                  ]"
                  v-model="settings.searchProvider"
                  block
                  size="sm"
                  class="max-w-48"
                />
                <template #fallback>
                  <SelectField
                    id="search-provider-select"
                    disabled
                    :items="[{ label: $t('common.loading'), value: 'loading' }]"
                    block
                    size="sm"
                    class="max-w-48"
                  />
                </template>
              </ClientOnly>

              <!-- Provider description -->
              <p class="text-xs text-fg-subtle mt-2">
                {{
                  settings.searchProvider === 'algolia'
                    ? $t('settings.data_source.algolia_description')
                    : $t('settings.data_source.npm_description')
                }}
              </p>

              <!-- Algolia attribution -->
              <a
                v-if="settings.searchProvider === 'algolia'"
                href="https://www.algolia.com/developers"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-xs text-fg-subtle hover:text-fg-muted transition-colors mt-2"
              >
                {{ $t('search.algolia_disclaimer') }}
                <span class="i-lucide:external-link w-3 h-3" aria-hidden="true" />
              </a>
            </div>

            <div class="border-t border-border my-4" />

            <!-- Instant Search toggle -->
            <SettingsToggle
              :label="$t('settings.instant_search')"
              :description="$t('settings.instant_search_description')"
              v-model="settings.instantSearch"
            />
          </div>
        </section>

        <!-- SECURITY Section -->
        <section>
          <h2 class="text-xs text-fg-muted uppercase tracking-wider mb-4">
            {{ $t('settings.sections.security') }}
          </h2>
          <div class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6">
            <div class="space-y-2">
              <span class="block text-sm text-fg font-medium">
                {{ $t('settings.security_sources.label') }}
              </span>
              <p class="text-xs text-fg-muted mb-3">
                {{ $t('settings.security_sources.description') }}
              </p>
            </div>

            <!-- One shared grid so logo / label / switch / description line up
                 across every source. ClientOnly keeps the switch state (from
                 localStorage) from causing a hydration mismatch -->
            <ClientOnly>
              <div class="grid grid-cols-[auto_auto_auto_1fr] items-start gap-x-3 gap-y-4">
                <!-- OSV -->
                <span class="flex w-5 justify-center pt-0.5">
                  <SecuritySourceLogo source="osv" class="h-4" />
                </span>
                <label :for="osvSwitchId" class="text-sm text-fg font-medium cursor-pointer pt-px">
                  {{ $t('settings.security_sources.osv') }}
                </label>
                <SettingsSwitch
                  :id="osvSwitchId"
                  :aria-label="$t('settings.security_sources.osv')"
                  v-model="settings.securitySources.osv"
                />
                <p class="text-sm text-fg-muted min-w-0 mt-px">
                  {{ $t('settings.security_sources.osv_description') }}
                </p>

                <div class="col-span-4 border-t border-border" />

                <!-- Socket -->
                <span class="flex w-5 justify-center pt-0.5">
                  <SecuritySourceLogo source="socket" class="h-4" />
                </span>
                <label
                  :for="socketSwitchId"
                  class="text-sm font-medium pt-px"
                  :class="
                    sourceAvailability.socket
                      ? 'text-fg cursor-pointer'
                      : 'text-fg-muted cursor-not-allowed'
                  "
                >
                  {{ $t('settings.security_sources.socket') }}
                </label>
                <SettingsSwitch
                  :id="socketSwitchId"
                  :aria-label="$t('settings.security_sources.socket')"
                  :disabled="!sourceAvailability.socket"
                  v-model="socketEnabled"
                />
                <div class="min-w-0 mt-px">
                  <p class="text-sm text-fg-muted">
                    {{ $t('settings.security_sources.socket_description') }}
                  </p>
                  <p
                    v-if="!sourceAvailability.socket"
                    class="text-xs text-fg-subtle mt-1 flex items-center gap-1"
                  >
                    <span class="i-lucide:info w-3 h-3 shrink-0" aria-hidden="true" />
                    {{ $t('settings.security_sources.unavailable_on_deployment') }}
                  </p>
                </div>
              </div>

              <template #fallback>
                <div
                  class="grid grid-cols-[auto_auto_auto_1fr] items-center gap-x-3 gap-y-4"
                  aria-hidden="true"
                >
                  <template v-for="i in 2" :key="i">
                    <SkeletonBlock class="h-4 w-5" />
                    <SkeletonBlock class="h-4 w-14" />
                    <SkeletonBlock class="h-6 w-11 rounded-full" />
                    <SkeletonBlock class="h-4 w-full max-w-md" />
                  </template>
                </div>
              </template>
            </ClientOnly>

            <!-- Warning when every source is disabled -->
            <SecuritySourcesWarning
              v-if="!anySourceEnabled"
              :show-settings-link="false"
              class="mt-4"
            />
          </div>
        </section>

        <!-- LANGUAGE Section -->
        <section>
          <h2 class="text-xs text-fg-muted uppercase tracking-wider mb-4">
            {{ $t('settings.sections.language') }}
          </h2>
          <div class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6 space-y-4">
            <!-- Language selector -->
            <div class="space-y-2">
              <label for="language-select" class="block text-sm text-fg font-medium">
                {{ $t('settings.language') }}
              </label>

              <ClientOnly>
                <SelectField
                  id="language-select"
                  :items="locales.map(loc => ({ label: loc.name ?? '', value: loc.code }))"
                  v-model="currentLocale"
                  block
                  size="sm"
                  class="max-w-48"
                />
                <template #fallback>
                  <SelectField
                    id="language-select"
                    disabled
                    :items="[{ label: $t('common.loading'), value: 'loading' }]"
                    block
                    size="sm"
                    class="max-w-48"
                  />
                </template>
              </ClientOnly>
            </div>

            <!-- Translation helper for non-source locales -->
            <template v-if="currentLocaleStatus && !isSourceLocale">
              <div class="border-t border-border pt-4">
                <SettingsTranslationHelper :status="currentLocaleStatus" />
              </div>
            </template>

            <!-- Simple help link for source locale -->
            <template v-else>
              <a
                href="https://github.com/npmx-dev/npmx.dev/tree/main/i18n/locales"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg transition-colors duration-200 focus-visible:outline-accent/70 rounded"
              >
                <span class="i-simple-icons:github w-4 h-4" aria-hidden="true" />
                {{ $t('settings.help_translate') }}
              </a>
            </template>
            <div>
              <LinkBase
                :to="{ name: 'translation-status' }"
                class="font-sans text-fg-muted text-sm"
              >
                <span class="i-lucide:languages w-4 h-4" aria-hidden="true" />
                {{ $t('settings.translation_status') }}
              </LinkBase>
            </div>
          </div>
        </section>

        <!-- KEYBOARD SHORTCUTS Section -->
        <section>
          <h2 class="text-xs text-fg-muted uppercase tracking-wider mb-4">
            {{ $t('settings.sections.keyboard_shortcuts') }}
          </h2>
          <div class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6">
            <SettingsToggle
              :label="$t('settings.keyboard_shortcuts_enabled')"
              :description="$t('settings.keyboard_shortcuts_enabled_description')"
              v-model="settings.keyboardShortcuts"
            />
          </div>
        </section>

        <!-- DATA CORRECTION Section -->
        <section>
          <h2 class="text-xs text-fg-muted uppercase tracking-wider mb-4">
            {{ $t('settings.sections.data_correction') }}
          </h2>
          <div class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6 space-y-3">
            <p class="text-xs text-fg-muted">
              {{ $t('settings.data_correction_description') }}
            </p>
            <ButtonBase
              classicon="i-lucide:rotate-ccw"
              :disabled="isChartFilterResetDisabled"
              @click="resetChartFilter"
            >
              {{ $t('settings.reset_data_correction') }}
            </ButtonBase>
          </div>
        </section>

        <!-- RESET Section -->
        <section>
          <h2
            ref="resetHeadingRef"
            tabindex="-1"
            class="text-xs text-fg-muted uppercase tracking-wider mb-4"
          >
            {{ $t('settings.sections.reset') }}
          </h2>
          <div class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6 space-y-3">
            <p class="text-xs text-fg-muted">
              {{ $t('settings.reset_settings_description') }}
            </p>
            <div
              v-if="isConfirmingReset"
              role="group"
              aria-labelledby="reset-settings-confirm"
              class="flex flex-wrap items-center gap-2"
            >
              <span id="reset-settings-confirm" class="text-sm text-fg">
                {{ $t('settings.reset_settings_confirm') }}
              </span>
              <ButtonBase variant="primary" @click="confirmResetSettings">
                {{ $t('settings.sections.reset') }}
              </ButtonBase>
              <ButtonBase ref="resetCancelRef" @click="endResetConfirmation">
                {{ $t('common.cancel') }}
              </ButtonBase>
            </div>
            <ButtonBase
              v-else
              ref="resetTriggerRef"
              classicon="i-lucide:rotate-ccw"
              :disabled="isResetDisabled"
              @click="startResetConfirmation"
            >
              {{ $t('settings.reset_settings') }}
            </ButtonBase>
          </div>
        </section>
      </div>
    </article>
  </main>
</template>
