import { glob } from 'node:fs/promises'
import { createResolver, defineNuxtModule } from 'nuxt/kit'
import { joinURL } from 'ufo'

// nuxt-og-image 7.2 resolves runtime fonts through this internal virtual module. Its node
// binding fetches each font over HTTPS from the request's own origin with a `node` user agent,
// then retries in-process, which 404s on Vercel because the function has no static files.
// The id is internal, so the `vercel` CI job (test/e2e-vercel) renders every variant against it.
const FONT_ASSETS_MODULE = '#og-image-virtual/public-assets.mjs'
const FONT_PATTERN = '**/*.{woff2,woff,ttf,otf}'

/**
 * Bundles the public font files into the server output as server assets, and resolves
 * nuxt-og-image fonts from them at runtime.
 */
export default defineNuxtModule({
  meta: {
    name: 'og-image-fonts',
  },
  setup(_, nuxt) {
    const ogImage = nuxt.options.ogImage
    if (nuxt.options.dev || ogImage === false || ogImage?.enabled === false) {
      return
    }

    const resolver = createResolver(import.meta.url)

    nuxt.hook('nitro:config', nitroConfig => {
      if (!nitroConfig.virtual?.[FONT_ASSETS_MODULE]) {
        throw new Error(
          `[og-image-fonts] nuxt-og-image no longer registers \`${FONT_ASSETS_MODULE}\`, so OG image fonts cannot be bundled. Update modules/og-image-fonts.ts for the installed nuxt-og-image version.`,
        )
      }
      nitroConfig.virtual[FONT_ASSETS_MODULE] =
        `export { resolve } from ${JSON.stringify(resolver.resolve('./runtime/server/og-image-font-assets'))}`
    })

    nuxt.hook('nitro:init', nitro => {
      nitro.hooks.hook('rollup:before', async () => {
        let fonts = 0
        for (const { dir, baseURL = '/' } of nitro.options.publicAssets) {
          const count = await countFonts(dir)
          if (count) {
            fonts += count
            nitro.options.serverAssets.push({
              baseName: joinURL('og-image-fonts', baseURL),
              dir,
              pattern: FONT_PATTERN,
            })
          }
        }
        if (!fonts) {
          throw new Error(
            '[og-image-fonts] No font files found in the public assets, so runtime OG images would render without fonts.',
          )
        }
      })
    })
  },
})

async function countFonts(dir: string) {
  let count = 0
  for await (const _ of glob(FONT_PATTERN, { cwd: dir })) {
    count++
  }
  return count
}
