import type { ContributorStats } from '#shared/types/contributors'
import { describe, expect, it } from 'vite-plus/test'
import { CONTRIBUTORS_OVERVIEW, createContributorStats } from '~~/test/fixtures/contributors'
import { createContributorCard } from '#server/utils/contributor-card'
import { getContributorProfile } from '#shared/utils/contributor-stats'

function createCard(contributors: ContributorStats[], login: string, avatar: string | null = null) {
  const overview = { ...CONTRIBUTORS_OVERVIEW, contributors }
  return createContributorCard(overview, getContributorProfile(overview, login)!, avatar)
}

function getTitle(card: string) {
  return /<title[^>]*>(.*)<\/title>/.exec(card)?.[1]
}

function countDots(card: string) {
  return card.match(/h0/g)?.length
}

describe('createContributorCard', () => {
  const { contributors } = CONTRIBUTORS_OVERVIEW

  it('describes the contributor for screen readers', () => {
    expect(getTitle(createCard(contributors, 'octo-grace'))).toBe(
      'octo-grace helps build npmx: 2nd person to join, January 2026, 2 features · 3 fixes · 1 docs PR',
    )
  })

  it('leaves out what someone has not done', () => {
    const [ada] = contributors
    const counts = Object.fromEntries(Object.keys(ada!.counts).map(count => [count, 0]))
    const contributor = createContributorStats('octo-new', {
      counts: { ...ada!.counts, ...counts, comments: 1 },
    })

    expect(getTitle(createCard([contributor], 'octo-new'))).toMatch(/2026, 1 comment$/)
  })

  it('picks what someone can be proudest of', () => {
    const [ada] = contributors
    const writer = createContributorStats('octo-writer', {
      counts: { ...ada!.counts, comments: 1, docs: 21, issues: 1 },
      id: 9,
    })

    expect(getTitle(createCard([...contributors, writer], 'octo-writer'))).toContain('21 docs PRs')
  })

  it('gives everyone their own place by when they joined, whatever their rank', () => {
    const people = Array.from({ length: 50 }, (_, index) =>
      createContributorStats(`octo-${index + 1}`, { joinedAt: 50 - index, rank: index + 1 }),
    )
    const distances = ['octo-50', 'octo-25', 'octo-1'].map(login => {
      const [, x, y] = /class="ring" cx="([^"]+)" cy="([^"]+)"/.exec(createCard(people, login))!
      return Math.hypot(Number(x) / 100, Number(y) / 66)
    })

    expect(distances).toEqual([...distances].sort((a, b) => a - b))
    expect(distances[0]).toBeLessThan(0.2)
    expect(distances[2]).toBeGreaterThan(0.6)
  })

  it.each([
    [1, '1st'],
    [3, '3rd'],
    [11, '11th'],
    [22, '22nd'],
  ])('writes join order %i as %s', (joinOrder, ordinal) => {
    const people = Array.from({ length: 30 }, (_, index) =>
      createContributorStats(`octo-${index + 1}`, { joinedAt: index, rank: index + 1 }),
    )

    expect(getTitle(createCard(people, `octo-${joinOrder}`))).toContain(`${ordinal} person to join`)
  })

  it('shows everyone inside the card, however many there are', () => {
    const people = Array.from({ length: 1200 }, (_, index) =>
      createContributorStats(`octo-${index + 1}`, { rank: index + 1 }),
    )
    const card = createCard(people, 'octo-1200')
    const positions = [...card.matchAll(/M(-?[\d.]+) (-?[\d.]+)h0/g)]

    expect(countDots(card)).toBe(1200)
    expect(Math.max(...positions.map(([, x]) => Math.abs(Number(x))))).toBeLessThanOrEqual(100)
    expect(Math.max(...positions.map(([, , y]) => Math.abs(Number(y))))).toBeLessThanOrEqual(66)
  })

  it('shortens the longest names but keeps them in the description', () => {
    const login = 'octo-with-the-longest-name-github-allows'.slice(0, 39)
    const card = createCard([createContributorStats(login)], login)

    expect(card).toContain('…</text>')
    expect(getTitle(card)).toContain(login)
  })

  it('embeds the avatar, or a placeholder without one', () => {
    expect(createCard(contributors, 'octo-ada', 'data:image/png;base64,AA==')).toContain(
      '<image href="data:image/png;base64,AA=="',
    )
    expect(createCard(contributors, 'octo-ada')).not.toContain('<image')
  })
})
