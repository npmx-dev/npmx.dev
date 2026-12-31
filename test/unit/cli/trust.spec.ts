import * as v from 'valibot'
import { describe, expect, it } from 'vite-plus/test'
import {
  parseTrustedPublishers,
  parseTrustedPublishersText,
  trustGithub,
  trustGitlab,
  trustCircleci,
  trustRevoke,
} from '../../../cli/src/npm-client'
import {
  TrustGithubParamsSchema,
  TrustGitlabParamsSchema,
  TrustCircleciParamsSchema,
  TrustRevokeParamsSchema,
  validateOperationParams,
} from '../../../cli/src/schemas'

const UUID_A = '11111111-1111-1111-1111-111111111111'
const UUID_B = '22222222-2222-2222-2222-222222222222'
const UUID_C = '33333333-3333-3333-3333-333333333333'

describe('parseTrustedPublishers', () => {
  it('returns an empty list for empty or whitespace output', () => {
    expect(parseTrustedPublishers('')).toEqual([])
    expect(parseTrustedPublishers('   \n\t  ')).toEqual([])
  })

  it('parses a single GitHub config', () => {
    const stdout = JSON.stringify(
      {
        id: 'trust-1',
        type: 'github',
        repository: 'nuxt/nuxt',
        file: 'release.yml',
        environment: 'npm',
        permissions: ['createPackage', 'createStagedPackage'],
      },
      null,
      2,
    )

    expect(parseTrustedPublishers(stdout)).toEqual([
      {
        id: 'trust-1',
        type: 'github',
        repository: 'nuxt/nuxt',
        file: 'release.yml',
        environment: 'npm',
        permissions: ['createPackage', 'createStagedPackage'],
      },
    ])
  })

  it('parses concatenated pretty-printed JSON objects', () => {
    const stdout = [
      JSON.stringify(
        {
          id: 'trust-gh',
          type: 'github',
          repository: 'nuxt/nuxt',
          file: 'release.yml',
          permissions: ['createPackage'],
        },
        null,
        2,
      ),
      JSON.stringify(
        {
          id: 'trust-gl',
          type: 'gitlab',
          project: 'group/subgroup/project',
          file: '.gitlab-ci.yml',
          permissions: ['createStagedPackage'],
        },
        null,
        2,
      ),
      JSON.stringify(
        {
          id: 'trust-cc',
          type: 'circleci',
          orgId: UUID_A,
          projectId: UUID_B,
          pipelineDefinitionId: UUID_C,
          vcsOrigin: 'github/nuxt/nuxt',
          contextIds: [UUID_A, UUID_B],
          permissions: ['createPackage', 'createStagedPackage'],
        },
        null,
        2,
      ),
    ].join('\n')

    expect(parseTrustedPublishers(stdout)).toEqual([
      {
        id: 'trust-gh',
        type: 'github',
        repository: 'nuxt/nuxt',
        file: 'release.yml',
        permissions: ['createPackage'],
      },
      {
        id: 'trust-gl',
        type: 'gitlab',
        project: 'group/subgroup/project',
        file: '.gitlab-ci.yml',
        permissions: ['createStagedPackage'],
      },
      {
        id: 'trust-cc',
        type: 'circleci',
        orgId: UUID_A,
        projectId: UUID_B,
        pipelineDefinitionId: UUID_C,
        vcsOrigin: 'github/nuxt/nuxt',
        contextIds: [UUID_A, UUID_B],
        permissions: ['createPackage', 'createStagedPackage'],
      },
    ])
  })

  it('parses an array form', () => {
    const stdout = JSON.stringify([
      {
        id: 'trust-1',
        type: 'github',
        repository: 'owner/repo',
        file: 'publish.yaml',
        permissions: [],
      },
    ])

    expect(parseTrustedPublishers(stdout)).toEqual([
      {
        id: 'trust-1',
        type: 'github',
        repository: 'owner/repo',
        file: 'publish.yaml',
        permissions: [],
      },
    ])
  })

  it('falls back to unknown for unrecognized or malformed providers', () => {
    const stdout = [
      JSON.stringify(
        {
          id: 'trust-1',
          type: 'bitbucket',
          workspace: 'team',
          repo: 'project',
          permissions: ['createPackage'],
        },
        null,
        2,
      ),
      JSON.stringify(
        {
          id: 'trust-2',
          type: 'github',
          repository: 'owner/repo',
          permissions: ['createPackage'],
        },
        null,
        2,
      ),
    ].join('\n')

    expect(parseTrustedPublishers(stdout)).toEqual([
      {
        id: 'trust-1',
        type: 'unknown',
        rawType: 'bitbucket',
        permissions: ['createPackage'],
      },
      {
        id: 'trust-2',
        type: 'unknown',
        rawType: 'github',
        permissions: ['createPackage'],
      },
    ])
  })

  it('defaults missing permissions to an empty list', () => {
    const stdout = JSON.stringify({
      id: 'trust-1',
      type: 'github',
      repository: 'owner/repo',
      file: 'release.yml',
    })

    expect(parseTrustedPublishers(stdout)[0]?.permissions).toEqual([])
  })

  it('throws on malformed JSON', () => {
    expect(() => parseTrustedPublishers('{ not json')).toThrow(/JSON/)
    expect(() => parseTrustedPublishers('not json at all')).toThrow(
      'Invalid JSON in npm trust output',
    )
  })
})

describe('parseTrustedPublishersText', () => {
  it('parses plain-text npm trust list output', () => {
    const stdout = [
      'Authenticate your account at:',
      'https://www.npmjs.com/auth/cli/123',
      'Press ENTER to open in the browser...',
      '',
      'type: github',
      'id: trust-gh',
      'file: release.yml',
      'repository: nuxt/nuxt',
      'environment: npm',
      'permissions: publish, stage publish',
      '',
      'type: gitlab',
      'id: trust-gl',
      'file: .gitlab-ci.yml',
      'project: group/subgroup/project',
      'permissions: stage publish',
      '',
      'type: circleci',
      'id: trust-cc',
      'orgId: 11111111-1111-1111-1111-111111111111',
      'projectId: 22222222-2222-2222-2222-222222222222',
      'pipelineDefinitionId: 33333333-3333-3333-3333-333333333333',
      'vcsOrigin: github.com/nuxt/nuxt',
      'contextIds: 11111111-1111-1111-1111-111111111111, 22222222-2222-2222-2222-222222222222',
      'permissions: publish',
    ].join('\r\n')

    expect(parseTrustedPublishersText(stdout)).toEqual([
      {
        id: 'trust-gh',
        type: 'github',
        repository: 'nuxt/nuxt',
        file: 'release.yml',
        environment: 'npm',
        permissions: ['createPackage', 'createStagedPackage'],
      },
      {
        id: 'trust-gl',
        type: 'gitlab',
        project: 'group/subgroup/project',
        file: '.gitlab-ci.yml',
        permissions: ['createStagedPackage'],
      },
      {
        id: 'trust-cc',
        type: 'circleci',
        orgId: '11111111-1111-1111-1111-111111111111',
        projectId: '22222222-2222-2222-2222-222222222222',
        pipelineDefinitionId: '33333333-3333-3333-3333-333333333333',
        vcsOrigin: 'github.com/nuxt/nuxt',
        contextIds: [
          '11111111-1111-1111-1111-111111111111',
          '22222222-2222-2222-2222-222222222222',
        ],
        permissions: ['createPackage'],
      },
    ])
  })

  it('returns an empty list when npm reports no configurations', () => {
    expect(parseTrustedPublishersText('No trust configurations found for package (vue)')).toEqual(
      [],
    )
  })

  it('falls back to unknown for unrecognized provider types', () => {
    const stdout = ['type: bitbucket', 'id: trust-1', 'permissions: publish'].join('\n')

    expect(parseTrustedPublishersText(stdout)).toEqual([
      {
        id: 'trust-1',
        type: 'unknown',
        rawType: 'bitbucket',
        permissions: ['createPackage'],
      },
    ])
  })
})

describe('trusted publishing param schemas', () => {
  it('accepts valid GitHub params', () => {
    expect(
      v.safeParse(TrustGithubParamsSchema, {
        pkg: '@scope/pkg',
        repository: 'owner/repo',
        file: 'release.yml',
        environment: 'npm',
        allowPublish: 'true',
        allowStagePublish: 'false',
      }).success,
    ).toBe(true)

    expect(
      v.safeParse(TrustGithubParamsSchema, {
        pkg: 'pkg',
        repository: 'owner/repo',
        file: 'release.yaml',
        allowPublish: 'false',
        allowStagePublish: 'true',
      }).success,
    ).toBe(true)
  })

  it('rejects GitHub injection and empty optional fields', () => {
    const base = {
      pkg: 'pkg',
      repository: 'owner/repo',
      file: 'release.yml',
      allowPublish: 'true',
      allowStagePublish: 'false',
    }

    expect(v.safeParse(TrustGithubParamsSchema, { ...base, pkg: 'pkg;rm -rf /' }).success).toBe(
      false,
    )
    expect(
      v.safeParse(TrustGithubParamsSchema, { ...base, repository: 'owner/repo; rm -rf /' }).success,
    ).toBe(false)
    expect(v.safeParse(TrustGithubParamsSchema, { ...base, repository: 'owner' }).success).toBe(
      false,
    )
    expect(v.safeParse(TrustGithubParamsSchema, { ...base, file: '../evil.yml' }).success).toBe(
      false,
    )
    expect(v.safeParse(TrustGithubParamsSchema, { ...base, file: 'workflow.txt' }).success).toBe(
      false,
    )
    expect(v.safeParse(TrustGithubParamsSchema, { ...base, environment: '' }).success).toBe(false)
    expect(v.safeParse(TrustGithubParamsSchema, { ...base, environment: 'prod env' }).success).toBe(
      false,
    )
    expect(
      v.safeParse(TrustGithubParamsSchema, { ...base, environment: '--allow-publish' }).success,
    ).toBe(false)
    expect(
      v.safeParse(TrustGithubParamsSchema, { ...base, repository: '-owner/repo' }).success,
    ).toBe(false)
    expect(v.safeParse(TrustGithubParamsSchema, { ...base, file: '-release.yml' }).success).toBe(
      false,
    )
    expect(
      v.safeParse(TrustGithubParamsSchema, {
        ...base,
        allowPublish: 'false',
        allowStagePublish: 'false',
      }).success,
    ).toBe(false)
    expect(v.safeParse(TrustGithubParamsSchema, { ...base, allowPublish: 'yes' }).success).toBe(
      false,
    )
  })

  it('accepts valid GitLab params and rejects bad paths', () => {
    const base = {
      pkg: 'pkg',
      project: 'group/subgroup/project',
      file: '.gitlab-ci.yml',
      allowPublish: 'true',
      allowStagePublish: 'false',
    }
    expect(v.safeParse(TrustGitlabParamsSchema, base).success).toBe(true)
    expect(
      v.safeParse(TrustGitlabParamsSchema, { ...base, project: 'project', allowPublish: 'true' })
        .success,
    ).toBe(false)
    expect(v.safeParse(TrustGitlabParamsSchema, { ...base, project: 'a/b;evil' }).success).toBe(
      false,
    )
    expect(v.safeParse(TrustGitlabParamsSchema, { ...base, file: '/etc/evil.yml' }).success).toBe(
      false,
    )
    expect(v.safeParse(TrustGitlabParamsSchema, { ...base, file: 'a/../b.yml' }).success).toBe(
      false,
    )
    expect(v.safeParse(TrustGitlabParamsSchema, { ...base, file: 'a//b.yml' }).success).toBe(false)
    expect(v.safeParse(TrustGitlabParamsSchema, { ...base, file: 'config.json' }).success).toBe(
      false,
    )
    expect(
      v.safeParse(TrustGitlabParamsSchema, { ...base, project: '-group/project' }).success,
    ).toBe(false)
    expect(v.safeParse(TrustGitlabParamsSchema, { ...base, file: '-release.yml' }).success).toBe(
      false,
    )
  })

  it('accepts valid CircleCI params and rejects bad UUIDs or context ids', () => {
    const base = {
      pkg: 'pkg',
      orgId: UUID_A,
      projectId: UUID_B,
      pipelineDefinitionId: UUID_C,
      vcsOrigin: 'github/owner/repo',
      allowPublish: 'false',
      allowStagePublish: 'true',
    }
    expect(v.safeParse(TrustCircleciParamsSchema, base).success).toBe(true)
    expect(
      v.safeParse(TrustCircleciParamsSchema, { ...base, contextIds: `${UUID_A}, ${UUID_B}` })
        .success,
    ).toBe(true)
    expect(v.safeParse(TrustCircleciParamsSchema, { ...base, orgId: 'not-a-uuid' }).success).toBe(
      false,
    )
    expect(
      v.safeParse(TrustCircleciParamsSchema, { ...base, vcsOrigin: 'github/owner' }).success,
    ).toBe(false)
    expect(
      v.safeParse(TrustCircleciParamsSchema, { ...base, vcsOrigin: '-github.com/owner/repo' })
        .success,
    ).toBe(false)
    expect(v.safeParse(TrustCircleciParamsSchema, { ...base, contextIds: 'abc' }).success).toBe(
      false,
    )
    expect(
      v.safeParse(TrustCircleciParamsSchema, { ...base, contextIds: `${UUID_A}; rm -rf /` })
        .success,
    ).toBe(false)
  })

  it('validates trust revoke params', () => {
    expect(v.safeParse(TrustRevokeParamsSchema, { pkg: '@scope/pkg', id: 'trust-1' }).success).toBe(
      true,
    )
    expect(v.safeParse(TrustRevokeParamsSchema, { pkg: 'pkg', id: '-bad' }).success).toBe(false)
    expect(v.safeParse(TrustRevokeParamsSchema, { pkg: 'pkg', id: 'bad id' }).success).toBe(false)
    expect(v.safeParse(TrustRevokeParamsSchema, { pkg: 'pkg', id: '' }).success).toBe(false)
    expect(
      v.safeParse(TrustRevokeParamsSchema, { pkg: 'pkg; rm -rf /', id: 'trust-1' }).success,
    ).toBe(false)
  })

  it('dispatches validateOperationParams for trust operations', () => {
    expect(() =>
      validateOperationParams('trust:github', {
        pkg: 'pkg',
        repository: 'owner/repo',
        file: 'release.yml',
        allowPublish: 'true',
        allowStagePublish: 'false',
      }),
    ).not.toThrow()

    expect(() =>
      validateOperationParams('trust:gitlab', {
        pkg: 'pkg',
        project: 'owner/repo',
        file: '.gitlab-ci.yml',
        allowPublish: 'false',
        allowStagePublish: 'true',
      }),
    ).not.toThrow()

    expect(() =>
      validateOperationParams('trust:circleci', {
        pkg: 'pkg',
        orgId: UUID_A,
        projectId: UUID_B,
        pipelineDefinitionId: UUID_C,
        vcsOrigin: 'github/owner/repo',
        allowPublish: 'true',
        allowStagePublish: 'true',
      }),
    ).not.toThrow()

    expect(() =>
      validateOperationParams('trust:revoke', { pkg: 'pkg', id: 'trust-1' }),
    ).not.toThrow()

    expect(() => validateOperationParams('trust:revoke', { pkg: 'pkg', id: 'bad id' })).toThrow(
      /Invalid trusted publisher ID format/,
    )
  })
})

describe('trust npm-client validation before execution', () => {
  it('rejects invalid inputs without spawning npm', async () => {
    await expect(
      trustGithub('pkg', {
        repository: 'owner/repo; rm -rf /',
        file: 'release.yml',
        allowPublish: true,
        allowStagePublish: false,
      }),
    ).rejects.toThrow(/Invalid GitHub trust params/)

    await expect(
      trustGithub('pkg', {
        repository: 'owner/repo',
        file: 'release.yml',
        allowPublish: false,
        allowStagePublish: false,
      }),
    ).rejects.toThrow(/At least one/)

    await expect(
      trustGitlab('pkg', {
        project: 'group/project',
        file: '../evil.yml',
        allowPublish: true,
        allowStagePublish: false,
      }),
    ).rejects.toThrow(/Invalid GitLab trust params/)

    await expect(
      trustCircleci('pkg', {
        orgId: 'bad',
        projectId: UUID_B,
        pipelineDefinitionId: UUID_C,
        vcsOrigin: 'github/owner/repo',
        allowPublish: true,
        allowStagePublish: false,
      }),
    ).rejects.toThrow(/Invalid CircleCI trust params/)

    await expect(trustRevoke('pkg', 'bad id')).rejects.toThrow(/Invalid revoke trust params/)
  })
})
