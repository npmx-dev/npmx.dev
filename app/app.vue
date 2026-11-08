<script setup lang="ts">
import type { Directions } from '@nuxtjs/i18n'
import { useEventListener, onKeyDown, onKeyUp } from '@vueuse/core'
import { isEditableElement } from '~/utils/input'

const route = useRoute()
const router = useRouter()
const { locale, locales } = useI18n()

// Initialize user preferences (accent color, package manager) before hydration to prevent flash/CLS
initPreferencesOnPrehydrate()

const isHomepage = computed(() => route.name === 'index')
const isUnfurl = import.meta.server && !!useRequestEvent()?.context.unfurl
const showKbdHints = shallowRef(false)

const localeMap = locales.value.reduce(
  (acc, l) => {
    acc[l.code] = l.dir ?? 'ltr'
    return acc
  },
  {} as Record<string, Directions>,
)

const darkMode = usePreferredDark()
const colorMode = useColorMode()
const colorScheme = computed(() => {
  return {
    system: darkMode ? 'dark light' : 'light dark',
    light: 'only light',
    dark: 'only dark',
  }[colorMode.preference]
})

useHead({
  htmlAttrs: {
    'lang': () => locale.value,
    'dir': () => localeMap[locale.value] ?? 'ltr',
    'data-kbd-hints': () => showKbdHints.value,
  },
  titleTemplate: titleChunk => {
    return titleChunk ? titleChunk : 'npmx - Better npm Package Browser'
  },
  meta: [{ name: 'color-scheme', content: colorScheme }],
})

if (import.meta.server) {
  setJsonLd(createWebSiteSchema())
}

const keyboardShortcuts = useKeyboardShortcuts()
useCodeLigatures()
const { settings } = useSettings()

initKeyShortcuts()

onKeyDown(
  '/',
  e => {
    if (e.ctrlKey) {
      e.preventDefault()
      settings.value.instantSearch = !settings.value.instantSearch
      return
    }

    if (!keyboardShortcuts.value || isEditableElement(e.target)) return
    e.preventDefault()

    const searchInput = document.querySelector<HTMLInputElement>(
      'input[type="search"], input[name="q"]',
    )

    if (searchInput) {
      searchInput.focus()
      return
    }

    router.push({ name: 'search' })
  },
  { dedupe: true },
)

onKeyDown(
  '?',
  e => {
    if (!keyboardShortcuts.value || isEditableElement(e.target)) return
    e.preventDefault()
    showKbdHints.value = true
  },
  { dedupe: true },
)

onKeyUp(
  '?',
  e => {
    if (!keyboardShortcuts.value || isEditableElement(e.target)) return
    e.preventDefault()
    showKbdHints.value = false
  },
  { dedupe: true },
)

// Light dismiss fallback for browsers that don't support closedby="any" (Safari + old Chrome/Firefox)
// https://codepen.io/paramagicdev/pen/gbYompq
// see: https://github.com/npmx-dev/npmx.dev/pull/522#discussion_r2749978022
function handleModalLightDismiss(e: MouseEvent) {
  const target = e.target as HTMLElement
  if (target.tagName === 'DIALOG' && target.hasAttribute('open')) {
    const rect = target.getBoundingClientRect()
    const isOutside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom

    if (!isOutside) return
    ;(target as HTMLDialogElement).close()
  }
}

if (import.meta.client) {
  // Feature check for native light dismiss support via closedby="any"
  // https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog#closedby
  const supportsClosedBy =
    typeof HTMLDialogElement !== 'undefined' &&
    typeof HTMLDialogElement.prototype === 'object' &&
    'closedBy' in HTMLDialogElement.prototype
  if (!supportsClosedBy) {
    useEventListener(document, 'click', handleModalLightDismiss)
  }
}

const isBlogPostRoute = computed(() => {
  return route.path.startsWith('/blog/') && route.path !== '/blog/'
})

// This is a priority bug that when we set og:image at the component level via useSeoMeta,
// it is ignored and the image from app.vue is written over it.
if (!isBlogPostRoute.value) {
  // title and description will be inferred
  // this will be overridden by upstream pages that use different templates
  defineOgImage('Page.takumi', {}, { alt: 'npmx — a fast, modern browser for the npm registry' })
}
</script>

<template>
  <div class="min-h-screen flex flex-col bg-bg text-fg">
    <NuxtPwaAssets />
    <LinkBase to="#main-content" external variant="button-primary" class="skip-link">{{
      $t('common.skip_link')
    }}</LinkBase>

    <AppHeader v-if="!isUnfurl" :show-logo="!isHomepage" />

    <NuxtRouteAnnouncer v-slot="{ message }">
      {{ route.name === 'search' ? `${$t('search.title_packages')} - npmx` : message }}
    </NuxtRouteAnnouncer>

    <NuxtAnnouncer />

    <div id="main-content" class="flex-1 flex flex-col">
      <NuxtPage />
    </div>

    <template v-if="!isUnfurl">
      <CommandPalette />
      <CollectionAddToModal />

      <AppFooter />

      <ScrollToTop />
    </template>
  </div>
</template>

<style scoped>
/* Skip link */
.skip-link {
  position: fixed;
  top: -100%;
  z-index: 100;
}

.skip-link:focus {
  top: 0;
}
</style>

<style>
/* Keyboard shortcut highlight on "?" key press */
kbd {
  position: relative;
}

kbd::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: 0 0 4px 2px var(--accent);
  opacity: 0;
  transition: opacity 200ms ease-out;
  pointer-events: none;
}

html[data-kbd-hints='true'] kbd::before {
  opacity: 1;
}
</style>
