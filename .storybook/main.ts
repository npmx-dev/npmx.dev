import type { StorybookConfig } from '@storybook-vue/nuxt'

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
    options: { docgen: 'vue-component-meta' },
  },
  typescript: {
    docgenTsconfig: '../.nuxt/tsconfig.app.json',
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
    const clientBuild = newConfig.environments?.client?.build
    if (clientBuild) {
      delete clientBuild.outDir
      if (clientBuild.rolldownOptions && 'input' in clientBuild.rolldownOptions) {
        delete clientBuild.rolldownOptions.input
      }
    }

    newConfig.plugins ??= []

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
