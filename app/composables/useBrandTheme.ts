import {
  brandThemeCss,
  findBrandTheme,
  findBrandThemeByName,
  isBrandThemePackage,
} from '#shared/utils/brand-themes'

const FADE_DURATION_MS = 600

/** Themes the page after the project it is about, when it is about a known color theme. */
export function useBrandTheme() {
  const route = useRoute()
  const { packageName } = usePackageRoute()
  const { settings } = useSettings()

  const knownId = computed(() => {
    if (!settings.value.brandThemes) return null
    const { username, org } = route.params as Record<string, string | string[] | undefined>
    const owner = typeof username === 'string' ? username : typeof org === 'string' ? org : null
    return findBrandTheme({ owner, packageName: packageName.value })
  })

  // A name that only mentions a theme needs its metadata to confirm it
  const mentionedId = computed(() =>
    !settings.value.brandThemes || knownId.value ? null : findBrandThemeByName(packageName.value),
  )

  const { data: metadata } = useAsyncData(
    () => `brand-theme:${packageName.value}`,
    async (_nuxtApp, { signal }) => {
      if (!mentionedId.value) return null
      const { keywords, repository } = await $fetch<SlimPackument>(
        `/api/registry/packument/${encodePackageName(packageName.value)}`,
        { signal },
      )
      return { keywords, name: packageName.value, repository }
    },
    { watch: [mentionedId], lazy: true },
  )

  const brandId = computed(() => {
    if (knownId.value) return knownId.value
    const id = mentionedId.value
    const loaded = metadata.value
    if (!id || loaded?.name !== packageName.value) return null
    return isBrandThemePackage(id, loaded) ? id : null
  })

  if (import.meta.client) {
    const fadeIn = () => {
      const root = document.documentElement
      root.dataset.brandFade = ''
      setTimeout(() => delete root.dataset.brandFade, FADE_DURATION_MS)
    }

    // Saved settings are only read on the client, so the first theme fades in too
    if (brandId.value) fadeIn()
    watch(brandId, fadeIn, { flush: 'sync' })
  }

  useHead({
    htmlAttrs: { 'data-brand': () => brandId.value ?? undefined },
    style: [
      {
        key: 'brand-theme',
        innerHTML: () => (brandId.value ? brandThemeCss(brandId.value) : ''),
      },
    ],
  })
}
