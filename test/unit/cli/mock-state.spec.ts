import { describe, expect, it, beforeEach } from 'vite-plus/test'
import { MockConnectorStateManager, createMockConnectorState } from '../../../cli/src/mock-state.ts'

function createManager() {
  const data = createMockConnectorState({ token: 'test-token', npmUser: 'testuser' })
  return new MockConnectorStateManager(data)
}

describe('MockConnectorStateManager: executeOperations', () => {
  let manager: MockConnectorStateManager

  beforeEach(() => {
    manager = createManager()
    manager.connect('test-token')
  })

  it('returns authFailure when a configured result has authFailure', () => {
    const op = manager.addOperation({
      type: 'org:add-user',
      params: { org: 'myorg', user: 'alice', role: 'developer' },
      description: 'Add alice',
      command: 'npm org set myorg alice developer',
    })
    manager.approveOperation(op.id)

    const result = manager.executeOperations({
      results: {
        [op.id]: {
          exitCode: 1,
          stderr: 'auth failure',
          authFailure: true,
        },
      },
    })

    expect(result.authFailure).toBe(true)
    expect(result.results).toHaveLength(1)
    expect(result.results[0]!.result.authFailure).toBe(true)
  })

  it('returns authFailure as undefined when no operations have auth failures', () => {
    const op = manager.addOperation({
      type: 'org:add-user',
      params: { org: 'myorg', user: 'alice', role: 'developer' },
      description: 'Add alice',
      command: 'npm org set myorg alice developer',
    })
    manager.approveOperation(op.id)

    const result = manager.executeOperations()

    // Default success path -- no auth failure
    expect(result.authFailure).toBeFalsy()
  })

  it('collects and deduplicates urls from operation results', () => {
    const op1 = manager.addOperation({
      type: 'org:add-user',
      params: { org: 'myorg', user: 'alice', role: 'developer' },
      description: 'Add alice',
      command: 'npm org set myorg alice developer',
    })
    const op2 = manager.addOperation({
      type: 'org:add-user',
      params: { org: 'myorg', user: 'bob', role: 'developer' },
      description: 'Add bob',
      command: 'npm org set myorg bob developer',
    })
    manager.approveOperation(op1.id)
    manager.approveOperation(op2.id)

    const result = manager.executeOperations({
      results: {
        [op1.id]: {
          exitCode: 0,
          stdout: 'ok',
          urls: ['https://npmjs.com/auth/abc'],
        },
        [op2.id]: {
          exitCode: 0,
          stdout: 'ok',
          urls: ['https://npmjs.com/auth/abc', 'https://npmjs.com/auth/def'],
        },
      },
    })

    expect(result.urls).toBeDefined()
    // Should be deduplicated
    expect(result.urls).toEqual(['https://npmjs.com/auth/abc', 'https://npmjs.com/auth/def'])
  })

  it('returns urls as undefined when no operations have urls', () => {
    const op = manager.addOperation({
      type: 'org:add-user',
      params: { org: 'myorg', user: 'alice', role: 'developer' },
      description: 'Add alice',
      command: 'npm org set myorg alice developer',
    })
    manager.approveOperation(op.id)

    const result = manager.executeOperations()

    expect(result.urls).toBeUndefined()
  })

  it('returns otpRequired when a configured result requires OTP and none provided', () => {
    const op = manager.addOperation({
      type: 'org:add-user',
      params: { org: 'myorg', user: 'alice', role: 'developer' },
      description: 'Add alice',
      command: 'npm org set myorg alice developer',
    })
    manager.approveOperation(op.id)

    const result = manager.executeOperations({
      results: {
        [op.id]: {
          exitCode: 1,
          stderr: 'otp required',
          requiresOtp: true,
        },
      },
    })

    expect(result.otpRequired).toBe(true)
  })

  it('returns both authFailure and urls together', () => {
    const op1 = manager.addOperation({
      type: 'org:add-user',
      params: { org: 'myorg', user: 'alice', role: 'developer' },
      description: 'Add alice',
      command: 'npm org set myorg alice developer',
    })
    const op2 = manager.addOperation({
      type: 'org:add-user',
      params: { org: 'myorg', user: 'bob', role: 'developer' },
      description: 'Add bob',
      command: 'npm org set myorg bob developer',
    })
    manager.approveOperation(op1.id)
    manager.approveOperation(op2.id)

    const result = manager.executeOperations({
      results: {
        [op1.id]: {
          exitCode: 1,
          stderr: 'auth failure',
          authFailure: true,
          urls: ['https://npmjs.com/login'],
        },
        [op2.id]: {
          exitCode: 0,
          stdout: 'ok',
        },
      },
    })

    expect(result.authFailure).toBe(true)
    expect(result.urls).toEqual(['https://npmjs.com/login'])
  })
})

describe('MockConnectorStateManager: trusted publishing', () => {
  const UUID_A = '11111111-1111-1111-1111-111111111111'
  const UUID_B = '22222222-2222-2222-2222-222222222222'
  const UUID_C = '33333333-3333-3333-3333-333333333333'

  let manager: MockConnectorStateManager

  beforeEach(() => {
    manager = createManager()
    manager.connect('test-token')
  })

  it('creates GitHub trust configs with mapped permissions', () => {
    const op = manager.addOperation({
      type: 'trust:github',
      params: {
        pkg: '@scope/pkg',
        repository: 'owner/repo',
        file: 'release.yml',
        environment: 'npm',
        allowPublish: 'true',
        allowStagePublish: 'false',
      },
      description: 'Add GitHub trusted publisher',
      command: 'npm trust github @scope/pkg --file release.yml --repo owner/repo --yes',
    })
    manager.approveOperation(op.id)
    manager.executeOperations()

    expect(manager.getTrustConfigs('@scope/pkg')).toEqual([
      {
        id: 'mock-trust-1',
        type: 'github',
        repository: 'owner/repo',
        file: 'release.yml',
        environment: 'npm',
        permissions: ['createPackage'],
      },
    ])
  })

  it('creates GitLab and CircleCI trust configs', () => {
    const gitlab = manager.addOperation({
      type: 'trust:gitlab',
      params: {
        pkg: '@scope/pkg',
        project: 'group/project',
        file: '.gitlab-ci.yml',
        allowPublish: 'false',
        allowStagePublish: 'true',
      },
      description: 'Add GitLab trusted publisher',
      command: 'npm trust gitlab @scope/pkg --file .gitlab-ci.yml --project group/project --yes',
    })
    const circleci = manager.addOperation({
      type: 'trust:circleci',
      params: {
        pkg: '@scope/pkg',
        orgId: UUID_A,
        projectId: UUID_B,
        pipelineDefinitionId: UUID_C,
        vcsOrigin: 'github/owner/repo',
        contextIds: `${UUID_A},${UUID_B}`,
        allowPublish: 'true',
        allowStagePublish: 'true',
      },
      description: 'Add CircleCI trusted publisher',
      command:
        'npm trust circleci @scope/pkg --org-id a --project-id b --pipeline-definition-id c --vcs-origin github/owner/repo --yes',
    })
    manager.approveOperation(gitlab.id)
    manager.approveOperation(circleci.id)
    manager.executeOperations()

    expect(manager.getTrustConfigs('@scope/pkg')).toEqual([
      {
        id: 'mock-trust-1',
        type: 'gitlab',
        project: 'group/project',
        file: '.gitlab-ci.yml',
        permissions: ['createStagedPackage'],
      },
      {
        id: 'mock-trust-2',
        type: 'circleci',
        orgId: UUID_A,
        projectId: UUID_B,
        pipelineDefinitionId: UUID_C,
        vcsOrigin: 'github/owner/repo',
        contextIds: [UUID_A, UUID_B],
        permissions: ['createPackage', 'createStagedPackage'],
      },
    ])
  })

  it('revokes a trusted publisher by id', () => {
    manager.setTrustData('pkg', [
      {
        id: 'trust-1',
        type: 'github',
        repository: 'owner/repo',
        file: 'release.yml',
        permissions: ['createPackage'],
      },
      {
        id: 'trust-2',
        type: 'gitlab',
        project: 'group/project',
        file: '.gitlab-ci.yml',
        permissions: ['createStagedPackage'],
      },
    ])

    const op = manager.addOperation({
      type: 'trust:revoke',
      params: { pkg: 'pkg', id: 'trust-1' },
      description: 'Revoke trusted publisher',
      command: 'npm trust revoke pkg --id trust-1',
    })
    manager.approveOperation(op.id)
    manager.executeOperations()

    expect(manager.getTrustConfigs('pkg')).toEqual([
      {
        id: 'trust-2',
        type: 'gitlab',
        project: 'group/project',
        file: '.gitlab-ci.yml',
        permissions: ['createStagedPackage'],
      },
    ])
  })

  it('clears trust data and counter on reset', () => {
    manager.setTrustData('pkg', [
      {
        id: 'trust-1',
        type: 'github',
        repository: 'owner/repo',
        file: 'release.yml',
        permissions: [],
      },
    ])
    manager.reset()

    expect(manager.getTrustConfigs('pkg')).toBeNull()

    const op = manager.addOperation({
      type: 'trust:github',
      params: {
        pkg: 'pkg',
        repository: 'owner/repo',
        file: 'release.yml',
        allowPublish: 'true',
        allowStagePublish: 'false',
      },
      description: 'Add GitHub trusted publisher',
      command: 'npm trust github pkg --file release.yml --repo owner/repo --yes',
    })
    manager.approveOperation(op.id)
    manager.executeOperations()

    expect(manager.getTrustConfigs('pkg')?.[0]?.id).toBe('mock-trust-1')
  })
})
