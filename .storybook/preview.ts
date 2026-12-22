import type { Preview } from '@storybook-vue/nuxt'
import { withThemeByDataAttribute } from '@storybook/addon-themes'
import { mswLoader } from 'msw-storybook-addon/csf3'
import { addons } from 'storybook/preview-api'
import { fn } from 'storybook/test'
import { getCurrentInstance } from 'vue'
import { currentLocales } from '../config/i18n'
import { ACCENT_COLORS } from '../shared/utils/constants'
import npmxDark from './theme'

// @ts-expect-error - dynamic global name
globalThis.defineOgImage = fn()

// Subscribe to locale changes from storybook-i18n addon (once, outside decorator)
let currentI18nInstance: any = null
addons.getChannel().on('LOCALE_CHANGED', (newLocale: string) => {
  currentI18nInstance?.setLocale(newLocale)
})

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    docs: {
      theme: npmxDark,
    },
  },
  initialGlobals: {
    locale: 'en-US',
    locales: currentLocales.reduce(
      (acc, locale) => {
        acc[locale.code] = locale.name
        return acc
      },
      {} as Record<string, string>,
    ),
  },
  // Provides toolbars to switch things like theming and language
  globalTypes: {
    accentColor: {
      name: 'Accent Color',
      description: 'Accent color',
      toolbar: {
        icon: 'paintbrush',
        dynamicTitle: true,
        items: [
          ...Object.keys(ACCENT_COLORS.light).map(color => ({
            value: color,
            title: color.charAt(0).toUpperCase() + color.slice(1),
          })),
          { value: undefined, title: 'No Accent' },
        ],
      },
    },
  },
  decorators: [
    withThemeByDataAttribute({
      themes: {
        Light: 'light',
        Dark: 'dark',
      },
      defaultTheme: 'Dark',
      attributeName: 'data-theme',
    }),
    (story, context) => {
      const { accentColor, locale, theme } = context.globals as {
        accentColor?: string
        locale?: string
        theme?: string
      }

      const themeClass = theme === 'Light' ? 'light' : 'dark'
      document.documentElement.classList.remove('light', 'dark')
      document.documentElement.classList.add(themeClass)

      // Set accent color from globals
      if (accentColor) {
        document.documentElement.style.setProperty('--accent-color', `var(--swatch-${accentColor})`)
      } else {
        document.documentElement.style.removeProperty('--accent-color')
      }

      return {
        template: '<story />',
        setup() {
          const i18n = getCurrentInstance()?.appContext.config.globalProperties.$i18n

          // Store i18n instance for LOCALE_CHANGED events
          currentI18nInstance = i18n

          // Set initial locale when component is created
          if (locale && i18n) {
            i18n.setLocale(locale)
          }
        },
      }
    },
  ],
  loaders: [mswLoader()],
}

export default preview
