import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { pageDecorator } from '../../.storybook/decorators'
import Accessibility from './accessibility.vue'

const meta = {
  component: Accessibility,
  parameters: {
    layout: 'fullscreen',
    nuxt: { route: '/accessibility' },
  },
  decorators: [pageDecorator],
} satisfies Meta<typeof Accessibility>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
