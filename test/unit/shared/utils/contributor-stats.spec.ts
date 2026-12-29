import type { Contribution, ActivityEntry } from '#shared/types/contributors'
import { describe, expect, it } from 'vite-plus/test'
import {
  buildContributorStats,
  getBusiestWeek,
  getContributorProfile,
  getDayDate,
  getLongestStreak,
  getPoints,
  getPullRequestType,
  getTopKind,
  groupByWeek,
  hasJoined,
  isBotLogin,
} from '#shared/utils/contributor-stats'

let nextKey = 0

function createContribution(overrides: Partial<Contribution> = {}): Contribution {
  nextKey += 1
  return {
    date: '2026-01-21T12:00:00Z',
    helpful: false,
    key: `key-${nextKey}`,
    login: 'octo-ada',
    reactions: 0,
    title: null,
    type: 'comment',
    url: 'https://github.com/npmx-dev/npmx.dev/issues/1',
    userId: 1,
    ...overrides,
  }
}

function createContributions(amount: number, overrides: Partial<Contribution>): Contribution[] {
  return Array.from({ length: amount }, () => createContribution(overrides))
}

describe('getPullRequestType', () => {
  it.each([
    ['feat: add charts', 'feature'],
    ['feat(ui)!: drop the old header', 'feature'],
    ['perf: cache likes', 'feature'],
    ['fix(i18n): complete translations', 'fix'],
    ['Fix the header', 'fix'],
    ['docs: explain fixtures', 'docs'],
    ['refactor(ui): split the page', 'chore'],
    ['ci: pin actions', 'chore'],
  ])('reads the type of "%s" from its title', (title, type) => {
    expect(getPullRequestType(title, [])).toBe(type)
  })

  it('falls back to labels, then to a feature', () => {
    expect(getPullRequestType('Update README', ['Documentation'])).toBe('docs')
    expect(getPullRequestType('fixture cleanup', ['maintenance'])).toBe('chore')
    expect(getPullRequestType('Update README', [])).toBe('feature')
  })

  it('does not mistake names of object properties for types', () => {
    expect(getPullRequestType('constructor: support options', ['__proto__'])).toBe('feature')
    expect(getPullRequestType('constructor: support options', ['bug'])).toBe('fix')
  })
})

describe('isBotLogin', () => {
  it('recognizes bots without catching people', () => {
    expect(isBotLogin('renovate[bot]')).toBe(true)
    expect(isBotLogin('npmx-bot')).toBe(true)
    expect(isBotLogin('talbot')).toBe(false)
  })
})

describe('hasJoined', () => {
  it.each([
    ['2026-01-19T23:59:00Z', 0],
    ['2026-01-20T00:01:00Z', 1],
  ])('counts someone who joined at %s from day %i', (date, firstDay) => {
    const { overview } = buildContributorStats([
      createContribution({ date: '2026-01-19T00:00:00Z', userId: 2 }),
      createContribution({ date }),
    ])
    const contributor = overview.contributors.find(({ id }) => id === 1)!

    expect(hasJoined(contributor, firstDay - 1)).toBe(false)
    expect(hasJoined(contributor, firstDay)).toBe(true)
  })
})

describe('buildContributorStats', () => {
  it('scores like npmxers does', () => {
    const { overview } = buildContributorStats([
      ...createContributions(2, { type: 'docs' }),
      ...createContributions(37, { type: 'chore' }),
      ...createContributions(47, { type: 'feature' }),
      ...createContributions(48, { type: 'fix' }),
      ...createContributions(10, { type: 'issue' }),
      ...createContributions(23, { helpful: true, type: 'issue' }),
      ...createContributions(401, { type: 'comment' }),
      ...createContributions(8, { helpful: true, type: 'comment' }),
      createContribution({ reactions: 446, type: 'unmerged_pull_request' }),
    ])

    expect(overview.contributors[0]).toMatchObject({
      counts: {
        chores: 37,
        comments: 409,
        docs: 2,
        features: 47,
        fixes: 48,
        helpfulComments: 8,
        helpfulIssues: 23,
        issues: 33,
        reactions: 446,
      },
      score: 1055,
    })
  })

  it('gives commits a point in their own kind of work', () => {
    const { overview } = buildContributorStats([
      createContribution({ kind: 'fixes', type: 'commit' }),
      createContribution({ kind: 'features', type: 'commit' }),
    ])

    expect(overview.contributors[0]).toMatchObject({
      counts: { commits: 2 },
      days: [[2, 10, 10, 0, 0]],
      score: 2,
    })
  })

  it('ranks by points and breaks ties by name', () => {
    const { overview } = buildContributorStats([
      createContribution({ login: 'octo-linus', type: 'fix', userId: 3 }),
      createContribution({ login: 'octo-grace', type: 'fix', userId: 2 }),
      createContribution({ login: 'octo-ada', type: 'feature', userId: 1 }),
    ])

    expect(overview.contributors.map(({ login, rank }) => [rank, login])).toEqual([
      [1, 'octo-ada'],
      [2, 'octo-grace'],
      [3, 'octo-linus'],
    ])
  })

  it('counts days from the Monday before the first contribution', () => {
    const { overview } = buildContributorStats([
      createContribution({ date: '2026-02-02T00:00:00Z', type: 'fix' }),
      createContribution({ date: '2026-01-25T23:59:59Z', type: 'issue' }),
      createContribution({ date: '2026-01-22T08:00:00Z', type: 'feature' }),
    ])

    expect(overview.startDate).toBe('2026-01-19')
    expect(overview.contributors[0]?.days).toEqual([
      [3, 70, 0, 0, 0],
      [6, 0, 0, 0, 10],
      [14, 0, 50, 0, 0],
    ])
    expect(overview.totals).toHaveLength(15)
    expect(overview.totals[6]).toEqual({ comments: 0, issues: 1, pullRequests: 0, reactions: 0 })
    expect(getDayDate(overview.startDate, 14).toISOString()).toBe('2026-02-02T00:00:00.000Z')
  })

  it('counts an item that shows up on two pages once', () => {
    const contribution = createContribution({ type: 'feature' })
    const { overview } = buildContributorStats([contribution, { ...contribution }])

    expect(overview.contributors[0]?.counts.features).toBe(1)
  })

  it('leaves out people without any points', () => {
    const { overview } = buildContributorStats([
      createContribution({ type: 'unmerged_pull_request' }),
      createContribution({ login: 'octo-grace', type: 'issue', userId: 2 }),
    ])

    expect(overview.contributors.map(({ login }) => login)).toEqual(['octo-grace'])
  })

  it('knows when someone joined', () => {
    const { overview } = buildContributorStats([
      createContribution({ date: '2026-01-20T00:00:00Z', type: 'unmerged_pull_request' }),
      createContribution({ date: '2026-01-22T12:00:00Z', type: 'fix' }),
    ])

    expect(overview.contributors[0]?.joinedAt).toBe(3.5)
  })

  it('remembers the first and the most loved contribution', () => {
    const { highlights } = buildContributorStats([
      createContribution({ date: '2026-03-01T00:00:00Z', reactions: 9, title: 'Loved' }),
      createContribution({ date: '2026-01-22T00:00:00Z', title: 'First' }),
    ])

    expect(highlights['octo-ada']?.first.title).toBe('First')
    expect(highlights['octo-ada']?.mostLoved).toMatchObject({ reactions: 9, title: 'Loved' })
  })
})

describe('getContributorProfile', () => {
  const { overview } = buildContributorStats([
    createContribution({ login: 'Octo-Ada', type: 'feature', userId: 1 }),
    createContribution({ login: 'octo-grace', type: 'fix', userId: 2 }),
  ])

  it('finds someone and their neighbors, whatever the case of the name', () => {
    expect(getContributorProfile(overview, 'OCTO-GRACE')).toMatchObject({
      contributor: { login: 'octo-grace', rank: 2 },
      contributorCount: 2,
      joinOrder: 2,
      next: null,
      previous: { login: 'Octo-Ada', rank: 1 },
    })
  })

  it('returns nothing for someone who is not listed', () => {
    expect(getContributorProfile(overview, 'octo-new')).toBeNull()
  })
})

describe('groupByWeek', () => {
  it('adds up the days of a week without losing points', () => {
    const days: ActivityEntry[] = [
      [0, 70, 0, 0, 5],
      [6, 0, 50, 0, 0],
      [7, 0, 0, 30, 0],
    ]

    expect(groupByWeek(days)).toEqual([
      [0, 70, 50, 0, 5],
      [1, 0, 0, 30, 0],
    ])
    expect(getPoints(groupByWeek(days))).toBe(getPoints(days))
  })
})

describe('activity helpers', () => {
  const weeks: ActivityEntry[] = [
    [0, 70, 0, 0, 5],
    [1, 0, 50, 0, 0],
    [4, 0, 100, 30, 0],
    [5, 0, 0, 0, 5],
    [6, 0, 0, 0, 5],
  ]

  it('adds up points by kind and until a week', () => {
    expect(getPoints(weeks)).toBe(26.5)
    expect(getPoints(weeks, 'fixes')).toBe(15)
    expect(getPoints(weeks, null, 1)).toBe(12.5)
    expect(getPoints(weeks, null, 0.5)).toBe(10)
  })

  it('finds the main kind of work, the longest streak and the busiest week', () => {
    expect(getTopKind(weeks)).toBe('fixes')
    expect(getTopKind(weeks, 0)).toBe('features')
    expect(getLongestStreak(weeks)).toBe(3)
    expect(getLongestStreak([])).toBe(0)
    expect(getBusiestWeek(weeks)?.[0]).toBe(4)
  })
})
