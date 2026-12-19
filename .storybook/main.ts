import type { StorybookConfig } from '@storybook-vue/nuxt'
import { createRequire } from 'node:module'

const config = {
  stories: [
    // List welcome first in sidebar
    '../app/storybook/welcome.mdx',
    '../app/**/*.@(mdx|stories.@(js|ts))',
  ],
  addons: [
    '@storybook/addon-a11y',
    '@storybook/addon-docs',
    '@storybook/addon-themes',
    'storybook-i18n',
    'msw-storybook-addon',
  ],
  framework: {
    name: '@storybook-vue/nuxt',
    options: { docgen: { plugin: 'vue-component-meta', tsconfig: '.nuxt/tsconfig.app.json' } },
  },
  staticDirs: [
    './.public',
    { from: '../public', to: '/' },
    { from: '../assets/fonts', to: '/fonts' },
  ],
  features: {
    backgrounds: false,
  },
  async viteFinal(newConfig) {
    newConfig.plugins ??= []

    // Nuxt 5 sets build.rolldownOptions.input inside environments.client, which
    // overrides the iframe input @storybook/builder-vite adds and skips the preview build.
    newConfig.plugins.push({
      name: 'restore-storybook-iframe-input',
      enforce: 'post',
      config(viteConfig, { command }) {
        if (command !== 'build') return
        const iframeEntry = createRequire(import.meta.url).resolve(
          '@storybook/builder-vite/input/iframe.html',
        )
        viteConfig.build ??= {}
        viteConfig.build.rolldownOptions = {
          ...viteConfig.build.rolldownOptions,
          input: iframeEntry,
          entry: undefined,
        }
        viteConfig.environments ??= {}
        viteConfig.environments.client ??= {}
        viteConfig.environments.client.build ??= {}
        viteConfig.environments.client.build.rolldownOptions = {
          ...viteConfig.environments.client.build.rolldownOptions,
          input: iframeEntry,
          entry: undefined,
        }
      },
    })

    newConfig.plugins.push({
      name: 'ignore-internals',
      transform(_, id) {
        if (id.includes('/app/pages/blog/') && id.endsWith('.md')) {
          return 'export default {}'
        }
      },
    })
    return newConfig
  },
} satisfies StorybookConfig

export default config
