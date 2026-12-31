import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { pageDecorator } from '../../.storybook/decorators'
import Sponsors from './sponsors.vue'

const meta = {
  component: Sponsors,
  parameters: {
    layout: 'fullscreen',
    nuxt: { route: '/sponsors' },
  },
  decorators: [pageDecorator],
} satisfies Meta<typeof Sponsors>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
