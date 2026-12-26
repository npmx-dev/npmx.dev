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

const UUID_A = '11111111-1111-1111-1111-111111111111'
const UUID_B = '22222222-2222-2222-2222-222222222222'
const UUID_C = '33333333-3333-3333-3333-333333333333'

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

  it('submits a GitLab publisher form with the expected operation', async () => {
    const component = await mountComponent()
    await openAddForm(component)

    await component.get('#trust-provider-select').setValue('gitlab')
    await component.get('#trust-gitlab-project').setValue('group/subgroup/project')
    await component.get('#trust-gitlab-file').setValue('.gitlab-ci.yml')
    await component.get('#trust-gitlab-environment').setValue('production')
    await component.get('form').trigger('submit')

    expect(mockAddOperation).toHaveBeenCalledWith({
      type: 'trust:gitlab',
      params: {
        pkg: '@scope/pkg',
        project: 'group/subgroup/project',
        file: '.gitlab-ci.yml',
        environment: 'production',
        allowPublish: 'false',
        allowStagePublish: 'true',
      },
      description:
        'Add GitLab trusted publisher group/subgroup/project (.gitlab-ci.yml) for @scope/pkg',
      command:
        'npm trust gitlab @scope/pkg --file .gitlab-ci.yml --project group/subgroup/project --env production --allow-stage-publish --yes',
    })
  })

  it('submits a CircleCI publisher form with the expected operation', async () => {
    const component = await mountComponent()
    await openAddForm(component)

    await component.get('#trust-provider-select').setValue('circleci')
    await component.get('#trust-circleci-org-id').setValue(UUID_A)
    await component.get('#trust-circleci-project-id').setValue(UUID_B)
    await component.get('#trust-circleci-pipeline-definition-id').setValue(UUID_C)
    await component.get('#trust-circleci-vcs-origin').setValue('github.com/owner/repo')
    await component.get('#trust-circleci-context-ids').setValue(`${UUID_A}, ${UUID_B}`)
    await findToggle(component, 'Allow npm publish').setValue(true)
    await component.get('form').trigger('submit')

    expect(mockAddOperation).toHaveBeenCalledWith({
      type: 'trust:circleci',
      params: {
        pkg: '@scope/pkg',
        orgId: UUID_A,
        projectId: UUID_B,
        pipelineDefinitionId: UUID_C,
        vcsOrigin: 'github.com/owner/repo',
        contextIds: `${UUID_A},${UUID_B}`,
        allowPublish: 'true',
        allowStagePublish: 'true',
      },
      description: 'Add CircleCI trusted publisher github.com/owner/repo for @scope/pkg',
      command: `npm trust circleci @scope/pkg --org-id ${UUID_A} --project-id ${UUID_B} --pipeline-definition-id ${UUID_C} --vcs-origin github.com/owner/repo --context-id ${UUID_A} --context-id ${UUID_B} --allow-publish --allow-stage-publish --yes`,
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

  it('keeps the form open when queueing the operation fails', async () => {
    mockAddOperation.mockResolvedValueOnce(null)
    const component = await mountComponent()
    await openAddForm(component)

    await component.get('#trust-github-repository').setValue('owner/repo')
    await component.get('#trust-github-file').setValue('release.yml')
    await component.get('form').trigger('submit')

    await vi.waitFor(() => {
      expect(component.text()).toContain(
        "Couldn't queue operation. Check the values and try again.",
      )
    })
    expect(component.find('form').exists()).toBe(true)
  })

  it('prevents closing or editing while submission is pending', async () => {
    let resolveOperation!: (value: { id: string }) => void
    mockAddOperation.mockReturnValueOnce(
      new Promise(resolve => {
        resolveOperation = resolve
      }),
    )
    const component = await mountComponent()
    await openAddForm(component)

    await component.get('#trust-github-repository').setValue('owner/repo')
    await component.get('#trust-github-file').setValue('release.yml')
    await component.get('form').trigger('submit')

    const form = component.get('form')
    const cancelButton = component.get('button[aria-label="Cancel adding trusted publisher"]')
    expect(form.attributes('inert')).toBeDefined()
    expect(cancelButton.attributes('disabled')).toBeDefined()

    await cancelButton.trigger('click')
    expect(component.find('form').exists()).toBe(true)

    resolveOperation({ id: 'op-1' })
    await vi.waitFor(() => {
      expect(component.find('form').exists()).toBe(false)
    })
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
