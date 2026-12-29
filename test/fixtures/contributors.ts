import type {
  ContributorProfile,
  ContributorsOverview,
  ContributorStats,
} from '#shared/types/contributors'

export function createContributorStats(
  login: string,
  overrides: Partial<ContributorStats> = {},
): ContributorStats {
  return {
    counts: {
      chores: 1,
      comments: 10,
      commits: 0,
      docs: 1,
      features: 2,
      fixes: 3,
      helpfulComments: 1,
      helpfulIssues: 1,
      issues: 2,
      reactions: 5,
    },
    days: [
      [3, 140, 50, 0, 60],
      [10, 0, 100, 70, 65],
    ],
    id: 1,
    joinedAt: 3.5,
    login,
    rank: 1,
    score: 49,
    ...overrides,
  }
}

export const CONTRIBUTORS_OVERVIEW: ContributorsOverview = {
  contributors: [
    createContributorStats('octo-ada'),
    createContributorStats('octo-grace', {
      id: 2,
      rank: 2,
      score: 25,
      days: [[11, 0, 250, 0, 0]],
      joinedAt: 11.2,
    }),
    createContributorStats('octo-linus', {
      id: 3,
      rank: 3,
      score: 7,
      days: [[58, 70, 0, 0, 0]],
      joinedAt: 58.9,
    }),
  ],
  startDate: '2026-01-19',
  totals: Array.from({ length: 60 }, () => ({
    comments: 3,
    issues: 1,
    pullRequests: 2,
    reactions: 4,
  })),
}

export const CONTRIBUTOR_PROFILE: ContributorProfile = {
  contributor: createContributorStats('octo-grace', { id: 2, rank: 2 }),
  contributorCount: 3,
  dayCount: 60,
  joinOrder: 2,
  startDate: '2026-01-19',
  highlights: {
    first: {
      date: '2026-01-22T10:00:00Z',
      reactions: 1,
      title: 'feat: add styling',
      type: 'feature',
      url: 'https://github.com/npmx-dev/npmx.dev/pull/1',
    },
    mostLoved: {
      date: '2026-01-27T10:00:00Z',
      reactions: 12,
      title: null,
      type: 'comment',
      url: 'https://github.com/npmx-dev/npmx.dev/issues/2#issuecomment-1',
    },
  },
  next: { id: 3, login: 'octo-linus', rank: 3, score: 7 },
  previous: { id: 1, login: 'octo-ada', rank: 1, score: 49 },
}
