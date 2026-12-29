import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import { computed, defineComponent, h } from 'vue'
import confirmEmail from '../../assets/email-templates/confirm-email.html?raw'
import deleteAccount from '../../assets/email-templates/delete-account.html?raw'
import plcOperation from '../../assets/email-templates/plc-operation.html?raw'
import resetPassword from '../../assets/email-templates/reset-password.html?raw'
import twoFactorCode from '../../assets/email-templates/two-factor-code.html?raw'
import updateEmail from '../../assets/email-templates/update-email.html?raw'

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

function renderTemplate(template: string, values: { token: string; handle: string }) {
  return template
    .replaceAll('{{token}}', () => escapeHtml(values.token))
    .replaceAll('{{handle}}', () => escapeHtml(values.handle))
}

const EmailTemplatePreview = defineComponent({
  name: 'EmailTemplatePreview',
  props: {
    template: { type: String, required: true },
    title: { type: String, required: true },
    token: { type: String, required: true },
    handle: { type: String, required: true },
    viewport: { type: String as () => 'desktop' | 'narrow', default: 'desktop' },
  },
  setup(props) {
    const srcdoc = computed(() =>
      renderTemplate(props.template, { token: props.token, handle: props.handle }),
    )
    const width = computed(() => (props.viewport === 'narrow' ? '375px' : '100%'))

    return () =>
      h('iframe', {
        title: `${props.title} email preview`,
        srcdoc: srcdoc.value,
        sandbox: '',
        style: {
          width: width.value,
          maxWidth: '100%',
          height: '640px',
          border: '1px solid #262626',
          borderRadius: '8px',
          background: '#0a0a0a',
          display: 'block',
          margin: '0 auto',
        },
      })
  },
})

const meta = {
  title: 'Email Templates',
  component: EmailTemplatePreview,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Renders the real HTML files from `assets/email-templates/` inside a sandboxed iframe with safe sample placeholders. Browser-based Storybook previews do not replace testing in actual email clients.',
      },
    },
  },
  argTypes: {
    template: { table: { disable: true } },
    title: { table: { disable: true } },
    viewport: {
      control: 'inline-radio',
      options: ['desktop', 'narrow'],
    },
    token: { control: 'text' },
    handle: { control: 'text' },
  },
  args: {
    token: 'EXMP-1234-DEMO',
    handle: 'example.bsky.social',
    viewport: 'desktop',
  },
} satisfies Meta<typeof EmailTemplatePreview>

export default meta
type Story = StoryObj<typeof meta>

export const ConfirmEmail: Story = {
  args: {
    template: confirmEmail,
    title: 'Confirm email',
  },
}

export const DeleteAccount: Story = {
  args: {
    template: deleteAccount,
    title: 'Delete account',
  },
}

export const PlcOperation: Story = {
  args: {
    template: plcOperation,
    title: 'PLC operation',
  },
}

export const ResetPassword: Story = {
  args: {
    template: resetPassword,
    title: 'Reset password',
  },
}

export const TwoFactorCode: Story = {
  args: {
    template: twoFactorCode,
    title: 'Two-factor code',
  },
}

export const UpdateEmail: Story = {
  args: {
    template: updateEmail,
    title: 'Update email',
  },
}
