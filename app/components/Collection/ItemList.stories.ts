import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import ItemList from './ItemList.vue'
import { mockCollection, mockPackageCards } from '../../storybook/mocks/handlers/collections'

const meta = {
  component: ItemList,
  tags: ['autodocs'],
  args: { items: mockCollection.items },
  decorators: [() => ({ template: '<div class="max-w-2xl"><story /></div>' })],
} satisfies Meta<typeof ItemList>

export default meta
type Story = StoryObj<typeof meta>

/** Packages with notes and a nested collection. */
export const Default: Story = {}

/** Card metadata still loading: names and notes show, the rest is a placeholder. */
export const LoadingPackageCards: Story = {
  args: { loading: true },
}

/** Packages shown as cards once their metadata has loaded. */
export const WithPackageCards: Story = {
  args: { packages: mockPackageCards },
}

/** An included collection that can't be shown. */
export const UnavailableCollection: Story = {
  args: {
    items: [
      {
        kind: 'collection',
        subjectRef: 'at://did:plc:x/dev.npmx.collection/3m5k5baifas2z',
        collection: null,
        unavailableReason: 'unresolvable',
      },
    ],
  },
}

/** Items written by other clients that we don't understand. */
export const UnknownItems: Story = {
  args: {
    items: [
      { kind: 'unknown', subjectRef: 'https://www.npmjs.com/package/zod', note: 'Wrong URL' },
    ],
  },
}
