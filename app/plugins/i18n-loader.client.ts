export default defineNuxtPlugin({
  enforce: 'post',
  env: { islands: false },
  setup(nuxtApp) {
    const { $i18n } = useNuxtApp()
    const { locale, locales, setLocale } = $i18n
    const { settings } = useSettings()
    const settingsLocale = settings.value.selectedLocale

    if (
      settingsLocale &&
      //   Check if the value is a supported locale
      locales.value.map(l => l.code).includes(settingsLocale) &&
      //   Check if the value is not a current locale
      settingsLocale !== locale.value
    ) {
      // Wait for hydration to finish in the SSR locale (en-US) before switching,
      // avoiding hydration mismatches when the locale chunk resolves early.
      nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
        void setLocale(settingsLocale)
      })
    }
  },
})
