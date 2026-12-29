export type ContributionKind = 'features' | 'fixes' | 'upkeep' | 'community'

export type ContributionType =
  | 'chore'
  | 'comment'
  | 'commit'
  | 'docs'
  | 'feature'
  | 'fix'
  | 'issue'
  | 'unmerged_pull_request'

export interface ContributionCounts {
  chores: number
  comments: number
  /** Commits that did not come from a pull request. */
  commits: number
  docs: number
  features: number
  fixes: number
  helpfulComments: number
  helpfulIssues: number
  issues: number
  reactions: number
}

/** One issue, pull request or comment, reduced to what the stats need. */
export interface Contribution {
  /** ISO timestamp of the merge for merged pull requests, of the creation for everything else. */
  date: string
  helpful: boolean
  /** What kind of work a commit was. Every other type implies it. */
  kind?: ContributionKind
  /** Unique across GitHub, so items seen on two pages count once. */
  key: string
  login: string
  reactions: number
  /** Comments have none. */
  title: string | null
  type: ContributionType
  url: string
  userId: number
}

/**
 * The index of a day or week, then the points earned in it per kind, in the order of
 * `CONTRIBUTION_KINDS`. Points are stored in tenths, which keeps them integers.
 */
export type ActivityEntry = [
  index: number,
  features: number,
  fixes: number,
  upkeep: number,
  community: number,
]

export interface ContributorStats {
  counts: ContributionCounts
  /** Only the days with activity, oldest first. */
  days: ActivityEntry[]
  id: number
  /** When they first contributed, in days since the start date. */
  joinedAt: number
  login: string
  /** Position by score, starting at 1. */
  rank: number
  score: number
}

export type ContributionHighlight = Pick<
  Contribution,
  'date' | 'reactions' | 'title' | 'type' | 'url'
>

export interface ContributorHighlights {
  first: ContributionHighlight
  mostLoved: ContributionHighlight | null
}

export interface ContributorsTotals {
  comments: number
  issues: number
  pullRequests: number
  reactions: number
}

export interface ContributorsOverview {
  contributors: ContributorStats[]
  /** ISO date of day 0, which is a Monday. */
  startDate: string
  /** Totals per day, with one entry for every day since `startDate`. */
  totals: ContributorsTotals[]
}

export type ContributorNeighbor = Pick<ContributorStats, 'id' | 'login' | 'rank' | 'score'>

export interface ContributorProfile {
  contributor: ContributorStats
  contributorCount: number
  dayCount: number
  highlights: ContributorHighlights
  /** 1 for the first person who ever contributed. */
  joinOrder: number
  next: ContributorNeighbor | null
  previous: ContributorNeighbor | null
  startDate: string
}
