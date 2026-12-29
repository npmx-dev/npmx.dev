import type { ContributionKind, ContributorStats } from '#shared/types/contributors'
import { getLongestStreak, getPoints, groupByWeek } from '#shared/utils/contributor-stats'

export interface RankedContributor {
  contributor: ContributorStats
  points: number
  position: number
}

export type ContributorRecordId =
  | 'comments'
  | 'docs'
  | 'features'
  | 'fixes'
  | 'helpfulIssues'
  | 'reactions'
  | 'streak'

export interface ContributorRecord {
  contributor: ContributorStats
  id: ContributorRecordId
  value: number
}

const NEWCOMER_DAYS = 28

const RECORD_VALUES: Record<ContributorRecordId, (contributor: ContributorStats) => number> = {
  features: ({ counts }) => counts.features,
  fixes: ({ counts }) => counts.fixes,
  docs: ({ counts }) => counts.docs,
  helpfulIssues: ({ counts }) => counts.helpfulIssues,
  comments: ({ counts }) => counts.comments,
  reactions: ({ counts }) => counts.reactions,
  streak: ({ days }) => getLongestStreak(groupByWeek(days)),
}

export const KIND_BACKGROUND_CLASSES: Record<ContributionKind, string> = {
  community: 'bg-contribution-community forced-color-adjust-none',
  features: 'bg-contribution-features forced-color-adjust-none',
  fixes: 'bg-contribution-fixes forced-color-adjust-none',
  upkeep: 'bg-contribution-upkeep forced-color-adjust-none',
}

export const KIND_FILL_CLASSES: Record<ContributionKind, string> = {
  community: 'fill-contribution-community',
  features: 'fill-contribution-features',
  fixes: 'fill-contribution-fixes',
  upkeep: 'fill-contribution-upkeep',
}

/** Sample people have negative ids, which GitHub never uses. */
export function isSampleContributor({ id }: Pick<ContributorStats, 'id'>): boolean {
  return id < 0
}

export function getContributorAvatarUrl(id: number, size: number): string {
  if (isSampleContributor({ id })) return getSampleAvatarUrl(id, size)

  return `https://avatars.githubusercontent.com/u/${id}?s=${size}&v=4`
}

function getSampleAvatarUrl(id: number, size: number): string {
  const hue = (-id * 137) % 360
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><rect width="64" height="64" fill="hsl(${hue} 45% 78%)"/><g fill="hsl(${hue} 45% 32%)"><circle cx="32" cy="25" r="11"/><circle cx="32" cy="62" r="21"/></g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** Everyone with points of the given kind, best first. */
export function rankContributors(
  contributors: ContributorStats[],
  kind: ContributionKind | null,
): RankedContributor[] {
  return contributors
    .map(contributor => ({ contributor, points: getPoints(contributor.days, kind) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points || a.contributor.rank - b.contributor.rank)
    .map(({ contributor, points }, index) => ({ contributor, points, position: index + 1 }))
}

/** The holder of every record. Contributors are sorted by rank, so a tie goes to the higher one. */
export function getContributorRecords(contributors: ContributorStats[]): ContributorRecord[] {
  const ids = Object.keys(RECORD_VALUES) as ContributorRecordId[]

  return ids.flatMap(id => {
    let record: ContributorRecord | null = null

    for (const contributor of contributors) {
      const value = RECORD_VALUES[id](contributor)
      if (value > (record?.value ?? 0)) record = { contributor, id, value }
    }

    return record ? [record] : []
  })
}

/** People whose first contribution happened in the last four weeks, latest first. */
export function getNewcomers(
  contributors: ContributorStats[],
  dayCount: number,
): ContributorStats[] {
  return contributors
    .filter(contributor => getFirstDay(contributor) >= dayCount - NEWCOMER_DAYS)
    .sort((a, b) => getFirstDay(b) - getFirstDay(a) || a.rank - b.rank)
}

export function matchesLogin(login: string, query: string): boolean {
  return login.toLowerCase().includes(query.trim().replace(/^@/, '').toLowerCase())
}

function getFirstDay({ days }: ContributorStats): number {
  return days[0]?.[0] ?? 0
}
