import process from 'node:process'
import { currentLocales } from './config/i18n'
import { isCI, isTest, provider } from 'std-env'

const isStorybook = process.env.STORYBOOK === 'true' || process.env.VITEST_STORYBOOK === 'true'

const undici = '~~/server/atproto-undici.ts'

export default defineNuxtConfig({
  modules: [
    '@unocss/nuxt',
    'nuxt-og-image',
    '@nuxtjs/html-validator',
    '@nuxt/scripts',
    '@nuxt/a11y',
    '@nuxt/test-utils',
    '@vite-pwa/nuxt',
    '@vueuse/nuxt',
    '@nuxtjs/i18n',
    '@nuxtjs/color-mode',
    ...(isStorybook ? [] : ['@nuxt/fonts']),
  ],

  $test: {
    debug: {
      hydration: true,
    },
  },

  colorMode: {
    preference: 'system',
    fallback: 'dark',
    dataValue: 'theme',
    storageKey: 'npmx-color-mode',
  },

  css: ['~/assets/main.css'],

  runtimeConfig: {
    sessionPassword: '',
    imageProxySecret: '',
    github: {
      orgToken: '',
    },
    oauthJwkOne: process.env.OAUTH_JWK_ONE || undefined,
    // Upstash Redis for distributed OAuth token refresh locking in production
    upstash: {
      redisRestUrl: process.env.UPSTASH_KV_REST_API_URL || process.env.KV_REST_API_URL || '',
      redisRestToken: process.env.UPSTASH_KV_REST_API_TOKEN || process.env.KV_REST_API_TOKEN || '',
    },
    public: {
      // Algolia npm-search index (maintained by Algolia & jsDelivr, used by yarnpkg.com et al.)
      algolia: {
        appId: 'OFCNCOG2CU',
        apiKey: 'f54e21fa3a2a0160595bb058179bfb1e',
        indexName: 'npm-search',
      },
    },
  },

  devtools: { enabled: true },

  devServer: {
    // Used with atproto oauth
    // https://atproto.com/specs/oauth#localhost-client-development
    host: '127.0.0.1',
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en-US' },
      title: 'npmx',
      link: [
        {
          rel: 'search',
          type: 'application/opensearchdescription+xml',
          title: 'npm',
          href: '/opensearch.xml',
        },
      ],
    },
  },

  vue: {
    compilerOptions: {
      isCustomElement: tag => tag === 'search',
    },
  },

  site: {
    url: 'https://npmx.dev',
    name: 'npmx',
    description: 'A fast, modern browser for the npm registry',
  },

  router: {
    options: {
      scrollBehaviorType: 'smooth',
    },
  },

  routeRules: {
    // API routes
    '/api/**': { isr: { expiration: 300, allowQuery: [] } },
    '/api/registry/badge/**': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: ['color', 'labelColor', 'label', 'name', 'style', 'value'],
      },
    },
    '/api/registry/image-proxy': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: ['url', 'sig'],
      },
    },
    '/api/registry/downloads/**': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: ['mode', 'filterOldVersions', 'filterThreshold', 'packages'],
      },
    },
    '/api/registry/timeline/**': {
      isr: {
        expiration: 300,
        passQuery: true,
        allowQuery: ['offset', 'limit', 'sort', 'stable-only', 'around', 'frozen-history'],
      },
    },
    '/api/changelog/md/**': {
      isr: {
        expiration: 60 * 60 * 2 /* 2 hours */,
        passQuery: true,
        allowQuery: ['host', 'raw'],
      },
    },
    '/api/changelog/releases/**': {
      isr: {
        expiration: 60 * 60 * 2 /* 2 hours */,
        passQuery: true,
        allowQuery: ['host'],
      },
    },
    '/api/repo/**': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: ['host'],
      },
    },
    '/api/registry/docs/**': {
      isr: { expiration: false, allowQuery: [] },
      cache: { maxAge: 365 * 24 * 60 * 60 },
    },
    '/api/registry/file/**': { isr: false },
    '/api/registry/provenance/**': {
      isr: { expiration: false, allowQuery: [] },
      cache: { maxAge: 365 * 24 * 60 * 60 },
    },
    '/api/registry/files/**': { isr: false },
    '/api/registry/package-meta/**': { isr: { expiration: 300, allowQuery: [] } },
    '/api/registry/install-size/**': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: ['frozen-history'],
      },
    },
    '/api/registry/license-change/**': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: ['version'],
      },
    },
    '/api/registry/analysis/**': getISRConfig(60 * 60 * 24 /* one day */, { allowQuery: [] }),
    '/api/registry/vulnerabilities/**': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/registry/readme/**': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/registry/org/**': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/registry/compare/**': { isr: { expiration: false, allowQuery: [] } },
    '/api/changelog/info/**': getISRConfig(60 * 60 * 2 /* 2 hours */, { allowQuery: [] }),
    '/api/jsr/**': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/github/issues/**': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/github/contributors-evolution/**': getISRConfig(60 * 60 * 24 /* one day */, {
      allowQuery: [],
    }),
    '/api/gravatar/**': getISRConfig(60 * 60 * 24 /* one day */, { allowQuery: [] }),
    '/api/contributors': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/repo-stats': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/atproto/pds-graphs': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/atproto/pds-users': getISRConfig(60 * 60 /* one hour */, { allowQuery: [] }),
    '/api/atproto/tangled-stats/**': getISRConfig(60 * 10 /* ten minutes */, { allowQuery: [] }),
    '/api/registry/compare-file/**': {
      isr: {
        expiration: false,
        passQuery: true,
        allowQuery: [
          'mergeModifiedLines',
          'maxChangeRatio',
          'maxDiffDistance',
          'inlineMaxCharEdits',
        ],
      },
    },
    '/api/registry/packument/**': {
      isr: {
        expiration: 300,
        // The transform is version-aware, so the version must be part of the cache key
        passQuery: true,
        allowQuery: ['version'],
      },
    },
    '/api/registry/pkg-pr-new/**': { isr: { expiration: 60, allowQuery: [] } },
    '/:pkg/.well-known/skills/**': { isr: { expiration: 3600, allowQuery: [] } },
    '/:scope/:pkg/.well-known/skills/**': { isr: { expiration: 3600, allowQuery: [] } },
    '/_avatar/**': {
      isr: { expiration: 3600, allowQuery: [] },
      proxy: 'https://www.gravatar.com/avatar/**',
    },
    '/opensearch.xml': { isr: { expiration: false, allowQuery: [] } },
    '/oauth-client-metadata.json': { prerender: true },
    '/.well-known/jwks.json': { prerender: true },
    '/.well-known/site.standard.publication': { prerender: true },
    '/api/leaderboard/likes': { isr: { expiration: 900, allowQuery: [] } },
    '/api/embed/downloads.svg': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: [
          'packages',
          'package',
          'metric',
          'startDate',
          'start',
          'endDate',
          'end',
          'mode',
          'granularity',
          'locale',
          'accent',
          'yLabel',
          'width',
          'height',
          'weeks',
          'months',
        ],
      },
    },
    // never cache
    '/api/auth/**': { isr: false, cache: false },
    '/api/social/**': { isr: false, cache: false },
    '/api/cron/**': { isr: false, cache: false },
    '/api/atproto/bluesky-comments': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: ['uri'],
      },
      cache: { maxAge: 3600 },
    },
    '/api/atproto/bluesky-author-profiles': {
      isr: {
        expiration: 60 * 60 /* one hour */,
        passQuery: true,
        allowQuery: ['authors'],
      },
      cache: { maxAge: 3600 },
    },
    '/api/opensearch/suggestions': {
      isr: {
        expiration: 60 * 60 * 24 /* one day */,
        passQuery: true,
        allowQuery: ['q'],
      },
    },
    // pages
    '/leaderboard/likes': getISRConfig(900, { allowQuery: [] }),
    '/package/**': getISRConfig(300, {
      fallback: 'html',
      passQuery: true,
      allowQuery: ['activeTab'],
    }),
    // payloads do not depend on the query, including the `_b` build id
    '/package/:name/_payload.json': getISRConfig(300, { fallback: 'json', allowQuery: [] }),
    '/package/:org/:name/_payload.json': getISRConfig(300, { fallback: 'json', allowQuery: [] }),
    // versioned package pages render per request; the page sets its own cdn cache header
    '/package/:name/v/:version': { isr: false },
    '/package/:org/:name/v/:version': { isr: false },
    // no payload is rendered for these, so requests get an uncached 404
    '/package/:name/v/:version/_payload.json': { isr: false },
    '/package/:org/:name/v/:version/_payload.json': { isr: false },
    // static pages
    '/': { prerender: true },
    '/200.html': { prerender: true },
    '/about': { prerender: true },
    '/accessibility': { prerender: true },
    '/brand': { prerender: true },
    '/privacy': { prerender: true },
    '/search': { isr: false, cache: false }, // never cache
    '/settings': { prerender: true },
    '/translation-status': { prerender: true },
    '/recharging': { prerender: true },
    '/pds': { isr: { expiration: 86400, allowQuery: [] } }, // revalidate daily
    '/blog/**': { prerender: true },
    '/blog/rss.xml': {
      prerender: true,
      headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/rss+xml' },
    },
    '/blog/atom.xml': {
      prerender: true,
      headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/atom+xml' },
    },
    '/noodles/**': { prerender: true },
    '/sponsors': { prerender: true },
    '/tools': { prerender: true },
    '/tools/deps-stats': { prerender: true },
    // lunaria status.json
    '/lunaria/status.json': {
      headers: {
        'Cache-Control': 'public, max-age=0, must-revalidate',
      },
    },
  },

  experimental: {
    // Implied by `staticRoutes`, but a root-level dynamic page means it can never apply.
    early404: false,
    entryImportMap: false,
    payloadExtraction: 'client',
    staticRoutes: true,
    typescriptPlugin: true,
    viteEnvironmentApi: !isStorybook,
    typedPages: true,
  },

  compatibilityDate: '2026-01-31',

  nitro: {
    // Node 26 uses Undici 8. Resolve fetch-node's static imports before Nitro drops the aliases.
    alias: { undici_v6: undici, undici_v7: undici, undici_v8: undici },
    experimental: {
      tasks: true,
    },
    // The Vercel preset ignores `scheduledTasks`, so cron hits a route that runs the task.
    // Vercel sends CRON_SECRET (set in the project) as a bearer token. The interval is
    // COLLECTIONS_INDEX_INTERVAL_MINUTES, which the UI quotes.
    vercel: {
      config: {
        version: 3,
        crons: [{ path: '/api/cron/collections-index', schedule: '*/5 * * * *' }],
      },
    },
    externals: {
      inline: [
        '@atproto-labs/fetch-node',
        'shiki',
        '@shikijs/langs',
        '@shikijs/themes',
        '@shikijs/types',
        '@shikijs/engine-javascript',
        '@shikijs/core',
      ],
      external: ['@deno/doc'],
    },
    esbuild: {
      options: {
        target: 'es2024',
        // HACK: Excluding node_modules is the default. Here, we exempt
        // .cache/nuxt/.nuxt/blog/posts.ts from that so that #blog/posts can be
        // imported, parsed and executed as TS in server/utils/feeds.ts by esbuild
        exclude: /node_modules\/(?!\.cache\/nuxt\/\.nuxt\/blog\/posts\.ts)/,
      },
    },
    rollupConfig: {
      output: {
        paths: {
          '@deno/doc': '@jsr/deno__doc',
        },
      },
    },
    // Storage configuration for local development
    // In production (Vercel), this is overridden by modules/cache.ts
    storage: {
      'fetch-cache': {
        driver: 'fsLite',
        base: './.cache/fetch',
      },
      'atproto': {
        driver: 'fsLite',
        base: './.cache/atproto',
      },
    },
    typescript: {
      tsConfig: {
        include: ['../test/unit/server/**/*.ts'],
      },
    },
    replace: {
      'import.meta.test': isTest,
    },
  },

  fonts: {
    local: {
      dirs: ['assets/fonts'],
    },
    providers: {
      fontshare: false,
    },
    experimental: {
      disableLocalFallbacks: true,
    },
    families: [
      {
        name: 'Geist',
        provider: 'local',
        weights: ['100 900'],
        display: 'optional',
        fallbacks: [
          'Arial',
          'Helvetica Neue',
          'Segoe UI',
          'Roboto',
          'Noto Sans',
          'Liberation Sans',
        ],
        global: true,
      },
      {
        name: 'Geist Mono',
        provider: 'local',
        weights: ['100 900'],
        display: 'optional',
        fallbacks: ['Courier New', 'Roboto Mono', 'Noto Sans Mono', 'Liberation Mono'],
        global: true,
      },
      {
        name: 'IBM Plex Sans Arabic',
        weights: ['400', '500', '600'],
        global: true,
        subsets: ['arabic'],
      },
      {
        name: 'Baloo 2',
        weights: [800],
        global: true,
      },
    ],
  },

  htmlValidator: {
    enabled: !isCI || (provider !== 'vercel' && !!process.env.VALIDATE_HTML),
    options: {
      rules: { 'meta-refresh': 'off' },
    },
    failOnError: true,
  },

  ogImage: {
    enabled: !isStorybook,
    cacheMaxAgeSeconds: 60 * 60 * 24, // 1 day, download counts change daily
    security: {
      // Signing and strict mode only activate when a secret is present (CI builds without one).
      strict: !!process.env.NUXT_APP_SECRET,
      secret: process.env.NUXT_APP_SECRET ? undefined : false,
      maxQueryParamSize: 2048,
      // HMAC signing is sufficient; origin pinning blocks localhost e2e runs
      // and adds no meaningful security on top of signed URLs.
      restrictRuntimeImagesToOrigin: false,
    },
  },

  pwa: {
    // Disable service worker
    disable: true,
    pwaAssets: {
      disabled: isStorybook,
      config: false,
    },
    manifest: {
      name: 'npmx',
      short_name: 'npmx',
      description: 'A fast, modern browser for the npm registry',
      theme_color: '#0a0a0a',
      background_color: '#0a0a0a',
      icons: [
        {
          src: 'pwa-64x64.png',
          sizes: '64x64',
          type: 'image/png',
        },
        {
          src: 'pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: 'maskable-icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
  },

  typescript: {
    tsConfig: {
      compilerOptions: {
        noUnusedLocals: true,
        allowImportingTsExtensions: true,
        paths: {
          '#cli/*': ['../cli/src/*'],
        },
      },
      include: ['../test/unit/app/**/*.ts'],
    },
    sharedTsConfig: {
      include: ['../test/unit/shared/**/*.ts'],
    },
    nodeTsConfig: {
      compilerOptions: {
        allowImportingTsExtensions: true,
        paths: {
          '#cli/*': ['../cli/src/*'],
          '#server/*': ['../server/*'],
          '#shared/*': ['../shared/*'],
        },
      },
      include: ['../*.ts', '../test/e2e/**/*.ts', '../test/e2e-vercel/**/*.ts'],
    },
  },

  vite: {
    css: {
      transformer: 'lightningcss',
    },
    optimizeDeps: {
      include: [
        '@vueuse/core',
        '@vueuse/integrations/useFocusTrap',
        '@vueuse/integrations/useFocusTrap/component',
        'vue-data-ui/vue-ui-sparkline',
        'vue-data-ui/vue-ui-xy',
        'vue-data-ui/vue-ui-scatter',
        'vue-data-ui/vue-ui-horizontal-bar',
        'vue-data-ui/vue-ui-stackbar',
        'vue-data-ui/vue-ui-heatmap',
        'virtua/vue',
        'verkit',
        'validate-npm-package-name',
        '@atproto/lex',
        'fast-npm-meta',
        '@floating-ui/vue',
        'algoliasearch/lite',
      ],
    },
  },

  i18n: {
    locales: currentLocales,
    defaultLocale: 'en-US',
    strategy: 'no_prefix',
    detectBrowserLanguage: false,
    langDir: 'locales',
  },

  imports: {
    dirs: ['~/composables', '~/composables/*/*.ts'],
  },
})

interface ISRConfigOptions {
  fallback?: 'html' | 'json'
  allowQuery?: string[]
  passQuery?: boolean
}
function getISRConfig(expirationSeconds: number, options: ISRConfigOptions = {}) {
  const extraISR = {
    ...(options.passQuery ? { passQuery: true } : {}),
    ...(options.allowQuery ? { allowQuery: options.allowQuery } : {}),
  }
  if (options.fallback) {
    return {
      isr: {
        expiration: expirationSeconds,
        fallback:
          options.fallback === 'html' ? 'spa.prerender-fallback.html' : 'payload-fallback.json',
        initialHeaders: options.fallback === 'json' ? { 'content-type': 'application/json' } : {},
        ...extraISR,
      } as { expiration: number },
    }
  }
  return {
    isr: {
      expiration: expirationSeconds,
      ...extraISR,
    },
  }
}
