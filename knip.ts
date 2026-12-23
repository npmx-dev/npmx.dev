import type { KnipConfig } from 'knip'

const config: KnipConfig = {
  treatConfigHintsAsErrors: true,
  treatTagHintsAsErrors: true,
  workspaces: {
    '.': {
      entry: [
        'i18n/**/*.ts',
        'lunaria.config.ts',
        'modules/*.ts',
        '.lighthouserc.cjs',
        'lighthouse-setup.cjs',
        'uno-preset-*.ts!',
        'scripts/**/*.ts',
        'pwa.config.ts',
        'service-worker/*.ts!',
        'server/atproto-undici.ts!', // Loaded through Nitro aliases in nuxt.config.ts.
        'test/e2e-vercel/{playwright.config,serve}.ts',
        '{*,.github/*,app/pages/blog/**}.md',
      ],
      project: [
        '**/*.{ts,vue,cjs,mjs,md,mdx}',
        '!test/fixtures/**',
        '!test/test-utils/**',
        '!test/e2e/helpers/**',
        '!cli/src/**',
        '!lexicons/**',
      ],
      msw: {
        entry: ['.storybook/.public/mockServiceWorker.js'],
      },
      ignoreDependencies: [
        'puppeteer',
        '@unplugin-pwa/core',
        '@unplugin-pwa/inspector',
        '@unplugin-pwa/vite',
        '@vite-pwa/nuxt-vite',
        '@vite-pwa/workbox-window',
        '@vite-pwa/workbox-build',
        '@vueuse/shared',
        '@nuxt/devtools',
        'lru-cache',
        // Imported by nuxt-og-image's virtual Nitro modules from the project root.
        'mocked-exports',
      ],
      ignoreUnresolved: ['#oauth/config'],
      ignoreFiles: ['app/components/UserCombobox.vue'],
    },
    'cli': {
      project: ['src/**/*.ts!', '!src/mock-*.ts'],
    },
    'docs': {
      entry: ['app/**/*.{ts,vue,css}', 'shared/**/*.{ts,vue,css}'],
      project: ['**/*.{ts,vue,cjs,mjs,css}'],
      ignoreDependencies: ['@nuxtjs/mdc'],
    },
  },
}

export default config
