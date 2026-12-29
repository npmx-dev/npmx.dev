import type {
  ActivityEntry,
  ContributorProfile,
  ContributorsOverview,
  ContributorStats,
} from '#shared/types/contributors'
import { http, HttpResponse } from 'msw'
import { getMergedPullRequestCount, getPoints } from '#shared/utils/contributor-stats'

const DAY_COUNT = 280

/** A few very active people and many occasional ones, the same on every run. */
const contributors: ContributorStats[] = Array.from({ length: 120 }, (_, index) => {
  const scale = 40 / (index + 1)
  const counts = {
    chores: Math.round(scale * ((index % 3) + 1) * 0.4),
    comments: Math.round(scale * 5) + 1,
    commits: index === 0 ? 40 : 0,
    docs: Math.round(scale * (index % 4 === 1 ? 1.5 : 0.1)),
    features: Math.round(scale * (index % 3 === 0 ? 1.6 : 0.4)),
    fixes: Math.round(scale * (index % 3 === 1 ? 1.8 : 0.5)),
    helpfulComments: Math.round(scale * 0.2),
    helpfulIssues: Math.round(scale * 0.6),
    issues: Math.round(scale) + 1,
    reactions: Math.round(scale * 4),
  }
  const activeDays = Math.max(Math.round(DAY_COUNT / 3 / (index / 4 + 1)), 1)
  const days = Array.from({ length: activeDays }, (_day, day): ActivityEntry => [
    (day * 3 + index * 7) % DAY_COUNT,
    Math.round((counts.features * 70) / activeDays),
    Math.round((counts.fixes * 50) / activeDays),
    Math.round((counts.docs * 40 + counts.chores * 30) / activeDays),
    Math.round((counts.issues * 10 + counts.comments * 5) / activeDays) + 1,
  ])
  const uniqueDays = [...new Map(days.map(day => [day[0], day])).values()].sort(
    (a, b) => a[0] - b[0],
  )

  return {
    counts,
    days: uniqueDays,
    id: index + 1,
    joinedAt: uniqueDays[0]?.[0] ?? 0,
    login: `mock-contributor-${index + 1}`,
    rank: index + 1,
    score: Math.round(getPoints(uniqueDays)),
  }
})

const contributorsOverview: ContributorsOverview = {
  contributors,
  startDate: '2026-01-19',
  totals: Array.from({ length: DAY_COUNT }, () => ({
    comments: Math.round(contributors.reduce((sum, c) => sum + c.counts.comments, 0) / DAY_COUNT),
    issues: Math.round(contributors.reduce((sum, c) => sum + c.counts.issues, 0) / DAY_COUNT),
    pullRequests: Math.round(
      contributors.reduce((sum, c) => sum + getMergedPullRequestCount(c.counts), 0) / DAY_COUNT,
    ),
    reactions: Math.round(contributors.reduce((sum, c) => sum + c.counts.reactions, 0) / DAY_COUNT),
  })),
}

const contributorProfile: ContributorProfile = {
  contributor: contributors[1]!,
  contributorCount: contributors.length,
  dayCount: DAY_COUNT,
  joinOrder: 2,
  startDate: contributorsOverview.startDate,
  highlights: {
    first: {
      date: '2026-01-22T10:00:00Z',
      reactions: 2,
      title: 'feat: add styling',
      type: 'feature',
      url: 'https://github.com/npmx-dev/npmx.dev/pull/1',
    },
    mostLoved: {
      date: '2026-02-02T10:00:00Z',
      reactions: 24,
      title: null,
      type: 'comment',
      url: 'https://github.com/npmx-dev/npmx.dev/issues/2#issuecomment-1',
    },
  },
  next: contributors[2]!,
  previous: contributors[0]!,
}

export const contributorsOverviewHandler = http.get('/api/contributor-stats', () =>
  HttpResponse.json(contributorsOverview),
)

export const contributorCardHandler = http.get('/api/contributor-stats/:username/card.svg', () =>
  HttpResponse.text(
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="160"><rect width="480" height="160" rx="12" fill="#808080"/></svg>',
    { headers: { 'Content-Type': 'image/svg+xml' } },
  ),
)

export const contributorProfileHandler = http.get('/api/contributor-stats/:username', () =>
  HttpResponse.json(contributorProfile),
)
