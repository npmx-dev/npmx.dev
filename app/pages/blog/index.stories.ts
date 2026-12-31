import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { pageDecorator } from '../../../.storybook/decorators'
import Blog from './index.vue'

const meta = {
  component: Blog,
  parameters: {
    layout: 'fullscreen',
    nuxt: { route: '/blog' },
  },
  decorators: [pageDecorator],
} satisfies Meta<typeof Blog>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
