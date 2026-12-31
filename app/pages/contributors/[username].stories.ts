import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { pageDecorator } from '../../../.storybook/decorators'
import {
  contributorCardHandler,
  contributorProfileHandler,
} from '../../storybook/mocks/handlers/contributors'
import ContributorProfile from './[username].vue'

const meta = {
  component: ContributorProfile,

  beforeEach({ msw }) {
    msw.use(contributorCardHandler, contributorProfileHandler)
  },

  parameters: {
    layout: 'fullscreen',
    nuxt: { route: '/contributors/mock-contributor-2' },
  },

  decorators: [pageDecorator],
} satisfies Meta<typeof ContributorProfile>

export default meta
type Story = StoryObj<typeof meta>

/** The profile of a very active contributor. */
export const Default: Story = {}
