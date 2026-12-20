import { describe, expect, it } from 'vite-plus/test'
import { repoApiPath } from '#shared/utils/repo-api'

describe('repoApiPath', () => {
  it('builds the route path for a provider without a self-hosted instance', () => {
    expect(repoApiPath({ provider: 'github', owner: 'vuejs', repo: 'core' }, 'issues')).toBe(
      '/api/repo/github/vuejs/core/issues',
    )
  })

  it('encodes a GitLab subgroup owner as a single path segment', () => {
    expect(
      repoApiPath(
        {
          provider: 'gitlab',
          owner: 'gitlab-org/gitlab-services',
          repo: 'design.gitlab.com',
          host: 'gitlab.com',
        },
        'issues',
      ),
    ).toBe('/api/repo/gitlab/gitlab-org%2Fgitlab-services/design.gitlab.com/issues?host=gitlab.com')
  })

  it('carries the self-hosted instance as a query parameter', () => {
    expect(
      repoApiPath(
        { provider: 'forgejo', owner: 'user', repo: 'repo', host: 'next.forgejo.org' },
        'issues',
      ),
    ).toBe('/api/repo/forgejo/user/repo/issues?host=next.forgejo.org')
  })
})
