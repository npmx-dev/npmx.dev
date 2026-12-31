import type {
  Contribution,
  ContributionCounts,
  ContributionHighlight,
  ContributionKind,
  ContributionType,
  ContributorHighlights,
  ContributorNeighbor,
  ContributorProfile,
  ContributorStats,
  ContributorsOverview,
  ContributorsTotals,
  ActivityEntry,
} from '#shared/types/contributors'

export const CONTRIBUTION_KINDS = [
  'features',
  'fixes',
  'upkeep',
  'community',
] as const satisfies ContributionKind[]

export const SCORE_RULES = [
  { count: 'features', kind: 'features', points: 7 },
  { count: 'fixes', kind: 'fixes', points: 5 },
  { count: 'docs', kind: 'upkeep', points: 4 },
  { count: 'chores', kind: 'upkeep', points: 3 },
  { count: 'helpfulIssues', kind: 'community', points: 3 },
  { count: 'helpfulComments', kind: 'community', points: 2 },
  { count: 'issues', kind: 'community', points: 1 },
  { count: 'commits', kind: null, points: 1 },
  { count: 'comments', kind: 'community', points: 0.5 },
  { count: 'reactions', kind: 'community', points: 0.1 },
] as const satisfies {
  count: keyof ContributionCounts
  kind: ContributionKind | null
  points: number
}[]

export const HELPFUL_REACTIONS_THRESHOLD = 3
export const HELPFUL_COMMENTS_THRESHOLD = 5

const POINTS_PRECISION = 10

/** In the order they are shown. Making something weighs more than how it was received. */
export const PROUD_STATS = [
  { id: 'features', min: 1, weight: 1.3 },
  { id: 'fixes', min: 1, weight: 1.3 },
  { id: 'docs', min: 1, weight: 1.3 },
  { id: 'commits', min: 1, weight: 1.3 },
  { id: 'issues', min: 1, weight: 1 },
  { id: 'comments', min: 1, weight: 1 },
  { id: 'reactions', min: 1, weight: 1 },
  { id: 'streak', min: 3, weight: 1 },
  { id: 'chores', min: 1, weight: 0.5 },
] as const satisfies { id: ProudStatId; min: number; weight: number }[]
const DAY_IN_MS = 24 * 60 * 60 * 1000
const DAYS_PER_WEEK = 7

const ORDINAL_SUFFIXES: Partial<Record<Intl.LDMLPluralRule, string>> = {
  few: 'rd',
  one: 'st',
  two: 'nd',
}

const TITLE_TYPE_RE = /^([a-z]+)[\s(:!]/i

const TITLE_TYPES = new Map<string, ContributionType>([
  ['build', 'chore'],
  ['chore', 'chore'],
  ['ci', 'chore'],
  ['docs', 'docs'],
  ['feat', 'feature'],
  ['fix', 'fix'],
  ['perf', 'feature'],
  ['refactor', 'chore'],
  ['style', 'chore'],
  ['test', 'chore'],
])

const LABEL_TYPES = new Map<string, ContributionType>([
  ['bug', 'fix'],
  ['chore', 'chore'],
  ['dependencies', 'chore'],
  ['docs', 'docs'],
  ['documentation', 'docs'],
  ['enhancement', 'feature'],
  ['feat', 'feature'],
  ['feature', 'feature'],
  ['fix', 'fix'],
  ['maintenance', 'chore'],
])

const COUNT_BY_TYPE: Partial<Record<ContributionType, keyof ContributionCounts>> = {
  chore: 'chores',
  comment: 'comments',
  commit: 'commits',
  docs: 'docs',
  feature: 'features',
  fix: 'fixes',
  issue: 'issues',
}

const HELPFUL_COUNT_BY_TYPE: Partial<Record<ContributionType, keyof ContributionCounts>> = {
  comment: 'helpfulComments',
  issue: 'helpfulIssues',
}

const PULL_REQUEST_TYPES = new Set<ContributionType>(['chore', 'docs', 'feature', 'fix'])

export function isBotLogin(login: string): boolean {
  return login.includes('[bot]') || login.endsWith('-bot')
}

export function getPullRequestType(title: string, labels: string[]): ContributionType {
  const prefix = TITLE_TYPE_RE.exec(title)?.[1]?.toLowerCase()
  const titleType = prefix ? TITLE_TYPES.get(prefix) : undefined
  if (titleType) return titleType

  for (const label of labels) {
    const labelType = LABEL_TYPES.get(label.toLowerCase())
    if (labelType) return labelType
  }

  return 'feature'
}

/** The start of the Monday before a date, in UTC. */
function getMonday(date: string): number {
  const day = new Date(date)
  const daysSinceMonday = (day.getUTCDay() + 6) % 7
  return Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() - daysSinceMonday)
}

export function getDayDate(startDate: string, day: number): Date {
  return new Date(Date.parse(startDate) + day * DAY_IN_MS)
}

/** English only, since it ends up in images that everyone sees in the same language. */
export function formatJoined(joinOrder: number, startDate: string, joinedAt: number): string {
  const rule = new Intl.PluralRules('en-US', { type: 'ordinal' }).select(joinOrder)
  const order = `${new Intl.NumberFormat('en-US').format(joinOrder)}${ORDINAL_SUFFIXES[rule] ?? 'th'}`
  const month = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  }).format(getDayDate(startDate, joinedAt))

  return `${order} person to join, ${month}`
}

/** Commits have no kind of their own, so it comes from their message, like for pull requests. */
export function getCommitKind(message: string): ContributionKind {
  const count = COUNT_BY_TYPE[getPullRequestType(message, [])]
  return SCORE_RULES.find(rule => rule.count === count)?.kind ?? 'features'
}

export function getWeek(day: number): number {
  return Math.floor(day / DAYS_PER_WEEK)
}

export function getWeekCount(dayCount: number): number {
  return Math.ceil(dayCount / DAYS_PER_WEEK)
}

export function groupByWeek(days: ActivityEntry[]): ActivityEntry[] {
  const weeks: ActivityEntry[] = []

  for (const [day, features, fixes, upkeep, community] of days) {
    const week = getWeek(day)
    let entry = weeks.at(-1)
    if (entry?.[0] !== week) {
      entry = [week, 0, 0, 0, 0]
      weeks.push(entry)
    }
    entry[1] += features
    entry[2] += fixes
    entry[3] += upkeep
    entry[4] += community
  }

  return weeks
}

export function getMergedPullRequestCount(counts: ContributionCounts): number {
  return counts.features + counts.fixes + counts.docs + counts.chores
}

/**
 * Points up to and including the entry at `until`, for one kind or for all of them. A fraction
 * counts that share of the next entry, so 4.5 is halfway through day 5.
 */
export function getPoints(
  entries: ActivityEntry[],
  kind: ContributionKind | null = null,
  until = Infinity,
): number {
  const kindIndex = kind ? CONTRIBUTION_KINDS.indexOf(kind) + 1 : null
  let points = 0

  for (const entry of entries) {
    const share = Math.min(until - entry[0] + 1, 1)
    if (share <= 0) break
    points += share * (kindIndex ? entry[kindIndex]! : entry[1] + entry[2] + entry[3] + entry[4])
  }

  return points / POINTS_PRECISION
}

/** Whether someone joined by a day, where a fraction means that the next day is under way. */
export function hasJoined({ joinedAt }: ContributorStats, day: number): boolean {
  return joinedAt < day + 1
}

export function getTopKind(entries: ActivityEntry[], until = Infinity): ContributionKind {
  let topKind: ContributionKind = 'community'
  let topPoints = 0

  for (const kind of CONTRIBUTION_KINDS) {
    const points = getPoints(entries, kind, until)
    if (points > topPoints) {
      topKind = kind
      topPoints = points
    }
  }

  return topKind
}

/** The most weeks in a row with at least one contribution. */
export function getLongestStreak(weeks: ActivityEntry[]): number {
  let longest = 0
  let current = 0
  let previousWeek: number | null = null

  for (const [week] of weeks) {
    current = previousWeek !== null && week === previousWeek + 1 ? current + 1 : 1
    longest = Math.max(longest, current)
    previousWeek = week
  }

  return longest
}

export function getBusiestWeek(weeks: ActivityEntry[]): ActivityEntry | null {
  let busiest: ActivityEntry | null = null

  for (const week of weeks) {
    if (!busiest || getPoints([week]) > getPoints([busiest])) busiest = week
  }

  return busiest
}

export function getContributorProfile(
  { contributors, startDate, totals }: ContributorsOverview,
  username: string,
): Omit<ContributorProfile, 'highlights'> | null {
  const login = username.toLowerCase()
  const index = contributors.findIndex(contributor => contributor.login.toLowerCase() === login)
  const contributor = contributors[index]
  if (!contributor) return null

  return {
    contributor,
    contributorCount: contributors.length,
    dayCount: totals.length,
    joinOrder: getJoinOrder(contributors, contributor),
    next: toNeighbor(contributors[index + 1]),
    previous: toNeighbor(contributors[index - 1]),
    startDate,
  }
}

/**
 * What someone can be proud of, best first, judged by how close it comes to the most anyone did.
 * The amounts themselves are absolute, so they never shrink when others do more.
 */
export function getProudStats(
  contributors: ContributorStats[],
  { counts, days }: ContributorStats,
): ProudStat[] {
  const amounts = getProudStatAmounts(counts, days)
  const everyone = contributors.map(contributor =>
    getProudStatAmounts(contributor.counts, contributor.days),
  )

  return PROUD_STATS.filter(({ id, min }) => amounts[id] >= min)
    .map(({ id, weight }) => {
      const best = Math.max(...everyone.map(stats => stats[id]))
      return { amount: amounts[id], id, pride: (amounts[id] / best) * weight }
    })
    .sort((a, b) => b.pride - a.pride)
    .map(({ amount, id }) => ({ amount, id }))
}

function getProudStatAmounts(
  counts: ContributionCounts,
  days: ActivityEntry[],
): Record<ProudStatId, number> {
  return {
    chores: counts.chores,
    comments: counts.comments,
    commits: counts.commits,
    docs: counts.docs,
    features: counts.features,
    fixes: counts.fixes,
    issues: counts.issues,
    reactions: counts.reactions,
    streak: getLongestStreak(groupByWeek(days)),
  }
}

export function buildContributorStats(contributions: Contribution[]): {
  highlights: Record<string, ContributorHighlights>
  overview: ContributorsOverview
} {
  const unique = [...new Map(contributions.map(item => [item.key, item])).values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  )
  const start = unique[0] ? getMonday(unique[0].date) : 0
  const totals: ContributorsTotals[] = []
  const contributors = new Map<number, ContributorDraft>()

  for (const contribution of unique) {
    const day = Math.floor((Date.parse(contribution.date) - start) / DAY_IN_MS)
    while (totals.length <= day) {
      totals.push({ comments: 0, issues: 0, pullRequests: 0, reactions: 0 })
    }
    addToTotals(totals[day]!, contribution)

    let draft = contributors.get(contribution.userId)
    if (!draft) {
      draft = createDraft(contribution)
      contributors.set(contribution.userId, draft)
    }
    draft.joinedAt ??= getJoinedAt(contribution, start)
    addToDraft(draft, contribution, day)
  }

  const ranked = Array.from(contributors.values(), draft => toRankableStats(draft))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points || a.stats.login.localeCompare(b.stats.login))

  return {
    highlights: Object.fromEntries(
      ranked.map(({ highlights, stats }) => [stats.login.toLowerCase(), highlights]),
    ),
    overview: {
      contributors: ranked.map(({ stats }, index) => Object.assign(stats, { rank: index + 1 })),
      startDate: new Date(start).toISOString().slice(0, 10),
      totals,
    },
  }
}

/** People who joined at the same time are ordered by rank. */
function getJoinOrder(
  contributors: ContributorStats[],
  { joinedAt, rank }: ContributorStats,
): number {
  const earlier = contributors.filter(
    other => other.joinedAt < joinedAt || (other.joinedAt === joinedAt && other.rank < rank),
  )
  return earlier.length + 1
}

function toNeighbor(contributor: ContributorStats | undefined): ContributorNeighbor | null {
  if (!contributor) return null

  const { id, login, rank, score } = contributor
  return { id, login, rank, score }
}

/** Only what earns points counts as joining. Rounded down, so it stays on the same day. */
function getJoinedAt({ date, reactions, type }: Contribution, start: number): number | null {
  if (!COUNT_BY_TYPE[type] && reactions === 0) return null

  return Math.floor(((Date.parse(date) - start) / DAY_IN_MS) * 100) / 100
}

function createDraft(contribution: Contribution): ContributorDraft {
  return {
    counts: {
      chores: 0,
      comments: 0,
      commits: 0,
      docs: 0,
      features: 0,
      fixes: 0,
      helpfulComments: 0,
      helpfulIssues: 0,
      issues: 0,
      reactions: 0,
    },
    first: contribution,
    id: contribution.userId,
    joinedAt: null,
    login: contribution.login,
    mostLoved: null,
    days: new Map(),
  }
}

function addToTotals(totals: ContributorsTotals, contribution: Contribution) {
  totals.reactions += contribution.reactions
  if (contribution.type === 'comment') totals.comments += 1
  if (contribution.type === 'issue') totals.issues += 1
  if (PULL_REQUEST_TYPES.has(contribution.type)) totals.pullRequests += 1
}

function addToDraft(draft: ContributorDraft, contribution: Contribution, day: number) {
  const { helpful, kind, reactions, type } = contribution

  if (reactions > (draft.mostLoved?.reactions ?? 0)) draft.mostLoved = contribution

  addCount(draft, day, 'reactions', reactions)
  const count = COUNT_BY_TYPE[type]
  if (count) addCount(draft, day, count, 1, kind)
  const helpfulCount = helpful ? HELPFUL_COUNT_BY_TYPE[type] : undefined
  if (helpfulCount) addCount(draft, day, helpfulCount, 1)
}

function addCount(
  draft: ContributorDraft,
  day: number,
  count: keyof ContributionCounts,
  amount: number,
  commitKind?: ContributionKind,
) {
  const rule = SCORE_RULES.find(scoreRule => scoreRule.count === count)
  const kind = rule?.kind ?? commitKind
  if (!rule || !kind || amount === 0) return

  draft.counts[count] += amount

  let entry = draft.days.get(day)
  if (!entry) {
    entry = [day, 0, 0, 0, 0]
    draft.days.set(day, entry)
  }
  const kindIndex = (CONTRIBUTION_KINDS.indexOf(kind) + 1) as 1 | 2 | 3 | 4
  entry[kindIndex] += Math.round(amount * rule.points * POINTS_PRECISION)
}

function toRankableStats(draft: ContributorDraft) {
  const days = [...draft.days.values()].sort((a, b) => a[0] - b[0])
  const points = getPoints(days)
  const stats: ContributorStats = {
    counts: draft.counts,
    id: draft.id,
    joinedAt: draft.joinedAt ?? 0,
    login: draft.login,
    rank: 0,
    score: Math.round(points),
    days,
  }
  const highlights: ContributorHighlights = {
    first: toHighlight(draft.first),
    mostLoved: draft.mostLoved ? toHighlight(draft.mostLoved) : null,
  }

  return { highlights, points, stats }
}

function toHighlight({ date, reactions, title, type, url }: Contribution): ContributionHighlight {
  return { date, reactions, title, type, url }
}

export type ProudStatId =
  | 'chores'
  | 'comments'
  | 'commits'
  | 'docs'
  | 'features'
  | 'fixes'
  | 'issues'
  | 'reactions'
  | 'streak'

export interface ProudStat {
  amount: number
  id: ProudStatId
}

interface ContributorDraft {
  counts: ContributionCounts
  first: Contribution
  id: number
  joinedAt: number | null
  login: string
  mostLoved: Contribution | null
  days: Map<number, ActivityEntry>
}
