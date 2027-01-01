import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import BaseSidebar from './BaseSidebar.vue'

/**
 * a basic sidebar component that is a normal `<aside>` on larger screens but on smaller screens hidden by default can be made visible by the popover api/exposed functions
 *
 * for smaller screens this component teleports to the body tag and is build on the popover api for better build in functionality & accessibility
 */
const meta = {
  component: BaseSidebar,
  tags: ['autodocs'],
  render: args => ({
    components: { BaseSidebar },
    setup: () => ({ args }),
    template: `<BaseSidebar v-bind="args">
      <ul class="ps-2">
        <li v-for="word of ['Lorem', 'ipsum', 'dolor', 'sit', 'amet']">{{ word }}</li>
      </ul>
  </BaseSidebar>`,
  }),
} satisfies Meta<typeof BaseSidebar>

export default meta
type Story = StoryObj<typeof meta>

export const StartAlignment: Story = {
  decorators: [
    (_story, { args }) => ({
      setup: () => ({ args }),
      template:
        '<div class="flex" style="min-height: 500px"><story /><div class="flex-1"/> <button :popovertarget="args.id">toggle</button></div>',
    }),
  ],
  args: {
    // @ts-ignore
    id: 'start-bar',
  },
}

export const EndAlignment: Story = {
  args: {
    align: 'end',
    // @ts-ignore
    id: 'end-bar',
  },
  decorators: [
    (_story, { args }) => ({
      setup: () => ({ args }),
      template:
        // <button :popovertarget="args.id">toggle</button>
        '<div class="flex" style="min-height: 500px"><div class="flex-1"><button :popovertarget="args.id">toggle</button></div><story /></div>',
    }),
  ],
}
