import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { pageDecorator } from '../../.storybook/decorators'
import Privacy from './privacy.vue'

const meta = {
  component: Privacy,
  parameters: {
    layout: 'fullscreen',
    nuxt: { route: '/privacy' },
  },
  decorators: [pageDecorator],
} satisfies Meta<typeof Privacy>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
