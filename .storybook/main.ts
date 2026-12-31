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
} satisfies StorybookConfig

export default config
