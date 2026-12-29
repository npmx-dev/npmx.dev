import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { pageDecorator } from '../../../.storybook/decorators'
import { contributorsOverviewHandler } from '../../storybook/mocks/handlers/contributors'
import Contributors from './index.vue'

const meta = {
  component: Contributors,

  beforeEach({ msw }) {
    msw.use(contributorsOverviewHandler)
  },

  parameters: {
    layout: 'fullscreen',
    nuxt: { route: '/contributors' },
  },

  decorators: [pageDecorator],
} satisfies Meta<typeof Contributors>

export default meta
type Story = StoryObj<typeof meta>

/** The bloom, its timeline and the leaderboard for a community of 120 people. */
export const Default: Story = {}
