import type { Contribution, ContributionType } from '#shared/types/contributors'
import process from 'node:process'
import { useRuntimeConfig } from 'nuxt/server'
import { buildContributorStats, getCommitKind } from '#shared/utils/contributor-stats'

const PEOPLE_COUNT = 340
const DAY_COUNT = 340
const MOST_CONTRIBUTIONS = 700
const START = Date.UTC(2026, 0, 19)
const DAY_IN_MS = 24 * 60 * 60 * 1000
const URL = 'https://github.com/npmx-dev/npmx.dev'

const TITLES: Partial<Record<ContributionType, string>> = {
  chore: 'chore: sample chore',
  commit: 'feat: sample commit',
  docs: 'docs: sample docs',
  feature: 'feat: sample feature',
  fix: 'fix: sample fix',
  issue: 'Sample issue',
}

/** What different people mostly do. Listed more than once means more often. */
const HABITS: ContributionType[][] = [
  ['feature', 'feature', 'fix', 'comment', 'comment', 'chore'],
  ['fix', 'fix', 'fix', 'issue', 'comment'],
  ['docs', 'docs', 'chore', 'comment'],
  ['comment', 'comment', 'comment', 'issue', 'issue', 'fix'],
  ['feature', 'commit', 'docs', 'fix', 'issue', 'comment'],
]

/** Only previews without a GitHub token, never production. */
export function shouldUseSampleStats(): boolean {
  return process.env.VERCEL_ENV === 'preview' && !useRuntimeConfig().github.orgToken
}

/** Made-up people with negative ids, which GitHub never uses. The same on every call. */
export function getSampleStats() {
  const random = createRandom()
  const contributions: Contribution[] = []

  for (let person = 1; person <= PEOPLE_COUNT; person++) {
    const joined = person === 1 ? 0 : random() ** 2 * (DAY_COUNT - 1)
    const activeDays = (DAY_COUNT - joined) * (person < 40 ? 1 : random())
    const amount = Math.ceil((MOST_CONTRIBUTIONS / person) * (0.6 + random() * 0.4))
    const habits = HABITS[Math.floor(random() * HABITS.length)]!

    for (let index = 0; index < amount; index++) {
      const type = habits[Math.floor(random() * habits.length)]!
      const day = index === 0 ? joined : joined + random() ** 1.5 * activeDays
      const title = TITLES[type] ?? null
      contributions.push({
        date: new Date(START + day * DAY_IN_MS).toISOString(),
        helpful: random() < 0.2,
        key: `${person}-${index}`,
        kind: type === 'commit' && title ? getCommitKind(title) : undefined,
        login: `sample-person-${person}`,
        reactions: Math.floor(random() ** 6 * 12),
        title,
        type,
        url: URL,
        userId: -person,
      })
    }
  }

  return buildContributorStats(contributions)
}

function createRandom(): () => number {
  let seed = 1
  return () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }
}
