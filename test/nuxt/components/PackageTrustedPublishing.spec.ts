import type { VueWrapper } from '@vue/test-utils'
import type { TrustedPublisher } from '~~/cli/src/types'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import TrustedPublishing from '~/components/Package/TrustedPublishing.vue'

const mockConnected = ref(true)
const mockLastExecutionTime = ref<number | null>(null)
const mockListPackageTrustedPublishers = vi.fn()
const mockAddOperation = vi.fn()

function createMockUseConnector() {
  return {
    isConnected: computed(() => mockConnected.value),
    lastExecutionTime: computed(() => mockLastExecutionTime.value),
    addOperation: mockAddOperation,
    listPackageTrustedPublishers: mockListPackageTrustedPublishers,
  }
}

mockNuxtImport('useConnector', () => createMockUseConnector)

const githubPublisher: TrustedPublisher = {
  id: 'trust-1',
  type: 'github',
  repository: 'owner/repo',
  file: 'release.yml',
  environment: 'npm',
  permissions: ['createPackage', 'createStagedPackage'],
}

const gitlabPublisher: TrustedPublisher = {
  id: 'trust-2',
  type: 'gitlab',
  project: 'group/subgroup/project',
  file: '.gitlab-ci.yml',
  permissions: ['createStagedPackage'],
}

let wrapper: VueWrapper | undefined

async function mountComponent() {
  wrapper = await mountSuspended(TrustedPublishing, {
    props: { packageName: '@scope/pkg' },
  })
  return wrapper
}

beforeEach(() => {
  mockConnected.value = true
  mockLastExecutionTime.value = null
  mockAddOperation.mockReset().mockResolvedValue({ id: 'op-1' })
  mockListPackageTrustedPublishers
    .mockReset()
    .mockResolvedValue({ publishers: [], authRequired: false, error: null })
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.clearAllMocks()
})

function findButton(component: VueWrapper, text: string) {
  const button = component.findAll('button').find(b => b.text().includes(text))
  if (!button) throw new Error(`Button not found: ${text}`)
  return button
}

async function openAddForm(component: VueWrapper) {
  await vi.waitFor(() => {
    expect(component.text()).toContain('+ Add trusted publisher')
  })
  await findButton(component, '+ Add trusted publisher').trigger('click')
}

function findToggle(component: VueWrapper, label: string) {
  const toggle = component
    .findAll('label')
    .find(item => item.text().trim() === label)
    ?.find('input[type="checkbox"]')
  if (!toggle) throw new Error(`Toggle not found: ${label}`)
  return toggle
}

describe('PackageTrustedPublishing', () => {
  it('renders nothing when disconnected', async () => {
    mockConnected.value = false
    const component = await mountComponent()

    expect(component.text()).toBe('')
    expect(mockListPackageTrustedPublishers).not.toHaveBeenCalled()
  })

  it('renders existing publishers with summary and permissions', async () => {
    mockListPackageTrustedPublishers.mockResolvedValue({
      publishers: [githubPublisher],
      authRequired: false,
      error: null,
    })
    const component = await mountComponent()

    await vi.waitFor(() => {
      expect(component.text()).toContain('Trusted Publishing')
      expect(component.text()).toContain('owner/repo')
      expect(component.text()).toContain('release.yml')
      expect(component.text()).toContain('GitHub')
      expect(component.text()).toContain('publish')
      expect(component.text()).toContain('stage publish')
    })
    expect(mockListPackageTrustedPublishers).toHaveBeenCalledWith('@scope/pkg', undefined)
  })

  it('revokes a trusted publisher via addOperation', async () => {
    mockListPackageTrustedPublishers.mockResolvedValue({
      publishers: [githubPublisher],
      authRequired: false,
      error: null,
    })
    const component = await mountComponent()

    await vi.waitFor(() => {
      expect(component.text()).toContain('owner/repo')
    })

    const revokeButton = component
      .findAll('button')
      .find(button => button.attributes('aria-label')?.startsWith('Revoke'))
    expect(revokeButton).toBeTruthy()

    await revokeButton!.trigger('click')

    expect(mockAddOperation).toHaveBeenCalledWith({
      type: 'trust:revoke',
      params: { pkg: '@scope/pkg', id: 'trust-1' },
      description: 'Revoke trusted publisher owner/repo · release.yml (npm) for @scope/pkg',
      command: 'npm trust revoke @scope/pkg --id trust-1',
    })
  })

  it('submits a GitHub publisher form with the expected operation', async () => {
    const component = await mountComponent()
    await openAddForm(component)

    await component.get('#trust-github-repository').setValue('owner/repo')
    await component.get('#trust-github-file').setValue('release.yml')
    await component.get('#trust-github-environment').setValue('npm')

    const publishToggle = findToggle(component, 'Allow npm publish')
    const stagePublishToggle = findToggle(component, 'Allow npm stage publish')
    expect((publishToggle.element as HTMLInputElement).checked).toBe(false)
    expect((stagePublishToggle.element as HTMLInputElement).checked).toBe(true)
    await publishToggle.setValue(true)

    await component.get('form').trigger('submit')

    expect(mockAddOperation).toHaveBeenCalledWith({
      type: 'trust:github',
      params: {
        pkg: '@scope/pkg',
        repository: 'owner/repo',
        file: 'release.yml',
        environment: 'npm',
        allowPublish: 'true',
        allowStagePublish: 'true',
      },
      description: 'Add GitHub trusted publisher owner/repo (release.yml) for @scope/pkg',
      command:
        'npm trust github @scope/pkg --file release.yml --repo owner/repo --env npm --allow-publish --allow-stage-publish --yes',
    })
  })

  it('requires at least one permission before submitting', async () => {
    const component = await mountComponent()
    await openAddForm(component)

    await findToggle(component, 'Allow npm stage publish').setValue(false)

    expect(component.text()).toContain('Select at least one permission')
    const submit = component.get('button[type="submit"]')
    expect(submit.attributes('disabled')).toBeDefined()
  })

  it('handles authRequired by authenticating in the browser and loading publishers', async () => {
    let resolveInteractive!: (value: {
      publishers: TrustedPublisher[]
      authRequired: boolean
      error: string | null
    }) => void
    const interactivePromise = new Promise<{
      publishers: TrustedPublisher[]
      authRequired: boolean
      error: string | null
    }>(resolve => {
      resolveInteractive = resolve
    })

    mockListPackageTrustedPublishers
      .mockResolvedValueOnce({
        publishers: [],
        authRequired: true,
        error: 'Authentication required',
      })
      .mockReturnValueOnce(interactivePromise)

    const component = await mountComponent()

    await vi.waitFor(() => {
      expect(component.text()).toContain('Authenticate in browser')
    })

    await findButton(component, 'Authenticate in browser').trigger('click')
    await nextTick()

    expect(mockListPackageTrustedPublishers).toHaveBeenLastCalledWith('@scope/pkg', {
      interactive: true,
    })
    expect(component.text()).toContain('Waiting for authentication...')

    resolveInteractive({
      publishers: [gitlabPublisher],
      authRequired: false,
      error: null,
    })

    await vi.waitFor(() => {
      expect(component.text()).toContain('group/subgroup/project')
      expect(component.text()).toContain('.gitlab-ci.yml')
    })
  })
})
