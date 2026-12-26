import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { pageDecorator } from '../../.storybook/decorators'
import Brand from './brand.vue'

const meta = {
  component: Brand,
  parameters: {
    layout: 'fullscreen',
    nuxt: { route: '/brand' },
  },
  decorators: [pageDecorator],
} satisfies Meta<typeof Brand>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
