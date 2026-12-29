import type { InferOutput } from 'valibot'
import { describe, expect, it, vi } from 'vite-plus/test'
import {
  collectPages,
  commentToContribution,
  commitToContribution,
  CONTRIBUTOR_STATS_VERSION,
  GitHubCommentsSchema,
  type GitHubCommitsSchema,
  type GitHubThreadsSchema,
  parsePage,
  threadToContribution,
} from '#server/utils/contributor-stats'
import { buildContributorStats } from '#shared/utils/contributor-stats'

vi.mock('nitro/cache', () => ({ defineCachedFunction: (fn: unknown) => fn }))

const USER = { id: 1, login: 'octo-ada', type: 'User' }

function createThread(
  overrides: Partial<InferOutput<typeof GitHubThreadsSchema>[number]> = {},
): InferOutput<typeof GitHubThreadsSchema>[number] {
  return {
    comments: 0,
    created_at: '2026-01-22T00:00:00Z',
    html_url: 'https://github.com/npmx-dev/npmx.dev/issues/1',
    labels: [],
    node_id: 'I_1',
    title: 'Show more details',
    user: USER,
    ...overrides,
  }
}

function createComment(
  overrides: Partial<InferOutput<typeof GitHubCommentsSchema>[number]> = {},
): InferOutput<typeof GitHubCommentsSchema>[number] {
  return {
    created_at: '2026-01-22T00:00:00Z',
    html_url: 'https://github.com/npmx-dev/npmx.dev/issues/1#issuecomment-1',
    node_id: 'IC_1',
    user: USER,
    ...overrides,
  }
}

function createListing(pageCount: number) {
  return vi.fn(async (page: number) => ({
    contributions:
      page > pageCount ? [] : [threadToContribution(createThread({ node_id: `I_${page}` }))!],
    hasNext: page < pageCount,
  }))
}

describe('parsePage', () => {
  it('reports an unexpected response as a server error', () => {
    expect(parsePage(GitHubCommentsSchema, [])).toEqual([])
    expect(() => parsePage(GitHubCommentsSchema, [{}])).toThrow(
      expect.objectContaining({ status: 502 }),
    )
  })
})

describe('CONTRIBUTOR_STATS_VERSION', () => {
  it('changes together with the shape of the stored stats', () => {
    const { highlights, overview } = buildContributorStats([threadToContribution(createThread())!])

    expect({
      contributor: Object.keys(overview.contributors[0]!).sort(),
      highlights: Object.keys(highlights['octo-ada']!).sort(),
      overview: Object.keys(overview).sort(),
      version: CONTRIBUTOR_STATS_VERSION,
    }).toEqual({
      contributor: ['counts', 'days', 'id', 'joinedAt', 'login', 'rank', 'score'],
      highlights: ['first', 'mostLoved'],
      overview: ['contributors', 'startDate', 'totals'],
      version: 2,
    })
  })
})

describe('collectPages', () => {
  it.each([1, 2, 11, 12, 37])('reads all of %i pages in order', async pageCount => {
    const contributions = await collectPages(createListing(pageCount))

    expect(contributions.map(({ key }) => key)).toEqual(
      Array.from({ length: pageCount }, (_, index) => `I_${index + 1}`),
    )
  })

  it('asks a single page listing only once', async () => {
    const listing = createListing(1)
    await collectPages(listing)

    expect(listing).toHaveBeenCalledTimes(1)
  })
})

describe('threadToContribution', () => {
  it('dates a merged pull request by its merge', () => {
    const contribution = threadToContribution(
      createThread({
        pull_request: { merged_at: '2026-02-03T00:00:00Z' },
        title: 'fix: align the header',
      }),
    )

    expect(contribution).toMatchObject({ date: '2026-02-03T00:00:00Z', type: 'fix' })
  })

  it('gives an unmerged pull request no type of its own', () => {
    const contribution = threadToContribution(createThread({ pull_request: { merged_at: null } }))

    expect(contribution?.type).toBe('unmerged_pull_request')
  })

  it.each([
    ['is completed', { state_reason: 'completed' }],
    ['has three reactions', { reactions: { total_count: 3 } }],
    ['has five comments', { comments: 5 }],
  ])('counts an issue as helpful when it %s', (_, overrides) => {
    expect(threadToContribution(createThread())?.helpful).toBe(false)
    expect(threadToContribution(createThread(overrides))?.helpful).toBe(true)
  })

  it.each([
    ['a bot account', { ...USER, type: 'Bot' }],
    ['a bot login', { ...USER, login: 'renovate-bot' }],
    ['a deleted account', null],
  ])('skips %s', (_, user) => {
    expect(threadToContribution(createThread({ user }))).toBeNull()
    expect(commentToContribution(createComment({ user }))).toBeNull()
  })
})

describe('commentToContribution', () => {
  it('counts a comment with three reactions as helpful', () => {
    expect(commentToContribution(createComment())?.helpful).toBe(false)
    expect(commentToContribution(createComment({ reactions: { total_count: 3 } }))?.helpful).toBe(
      true,
    )
  })
})

function toContribution(message: string, parents: unknown[] = [{}]) {
  const commit: InferOutput<typeof GitHubCommitsSchema>[number] = {
    author: USER,
    commit: { committer: { date: '2026-01-22T10:07:07Z' }, message },
    html_url: 'https://github.com/npmx-dev/npmx.dev/commit/1',
    node_id: 'C_1',
    parents,
  }
  return commitToContribution(commit)
}

describe('commitToContribution', () => {
  it('counts the commits that started a project', () => {
    expect(toContribution('feat: mvp\n\nIt works!', [])).toMatchObject({
      kind: 'features',
      title: 'feat: mvp',
      type: 'commit',
    })
    expect(toContribution('fix: align the header')?.kind).toBe('fixes')
    expect(toContribution('chore: init')?.kind).toBe('upkeep')
  })

  it('skips commits that belong to a pull request', () => {
    expect(toContribution('feat: add charts (#12)')).toBeNull()
    expect(toContribution('Merge pull request #12 from octo-ada/charts')).toBeNull()
    expect(toContribution('Merge branch main', [{}, {}])).toBeNull()
  })
})
