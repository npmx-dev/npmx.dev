import type { InferOutput } from 'valibot'
import { describe, expect, it, vi } from 'vite-plus/test'
import {
  collectPages,
  collectThreads,
  commentToContribution,
  commitToContribution,
  CONTRIBUTOR_STATS_VERSION,
  getNextCursor,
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

function getDates(count: number) {
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
  )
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

describe('collectThreads', () => {
  const PAGE_SIZE = 2

  function createThreadListing(dates: string[]) {
    return vi.fn(async (direction: 'asc' | 'desc', cursor: string | null) => {
      const threads = dates.map((date, index) => ({ date, key: `I_${index + 1}` }))
      if (direction === 'desc') threads.reverse()

      const start = Number(cursor ?? 0)
      const end = start + PAGE_SIZE
      const page = threads.slice(start, end)
      const hasNext = end < threads.length
      return {
        contributions: page.map(({ date, key }) =>
          threadToContribution(createThread({ created_at: date, node_id: key }))!,
        ),
        cursor: hasNext ? String(end) : null,
        isLast: !hasNext && page.length < PAGE_SIZE,
        keys: page.map(({ key }) => key),
      }
    })
  }

  it.each([0, 1, 2, 3, 4, 5, 8, 9, 30, 31])('reads all of %i threads', async count => {
    const contributions = await collectThreads(createThreadListing(getDates(count)))

    expect(new Set(contributions.map(({ key }) => key)).size).toBe(count)
  })

  it('reads threads that were created at the same moment', async () => {
    const [first, second, third] = getDates(3) as [string, string, string]
    const dates = [first, second, second, second, second, second, second, third]
    const contributions = await collectThreads(createThreadListing(dates))

    expect(new Set(contributions.map(({ key }) => key)).size).toBe(dates.length)
  })

  it('stops after a single full page of threads from the same moment', async () => {
    const [date] = getDates(1) as [string]
    const listing = createThreadListing([date, date])
    const contributions = await collectThreads(listing)

    expect(new Set(contributions.map(({ key }) => key)).size).toBe(2)
    expect(listing).toHaveBeenCalledTimes(2)
  })

  it('reads about half of the pages from each end', async () => {
    const listing = createThreadListing(getDates(40))
    await collectThreads(listing)

    expect(listing.mock.calls.length).toBeLessThanOrEqual(22)
  })

  it('fails when the way to the next page is missing', async () => {
    const listing = createThreadListing(getDates(9))
    const fetchPage = async (direction: 'asc' | 'desc', cursor: string | null) => ({
      ...(await listing(direction, cursor)),
      cursor: null,
    })

    await expect(collectThreads(fetchPage)).rejects.toMatchObject({ status: 502 })
  })
})

describe('getNextCursor', () => {
  const URL = 'https://api.github.com/repositories/1/issues?page=2&per_page=100'

  it('reads the cursor of the next page', () => {
    const link = `<${URL}&before=abc>; rel="prev", <${URL}&after=Y3Vy%3D%3D>; rel="next"`

    expect(getNextCursor(link)).toBe('Y3Vy==')
  })

  it.each([null, `<${URL}&before=abc>; rel="prev"`])('has none on the last page', link => {
    expect(getNextCursor(link)).toBeNull()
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
