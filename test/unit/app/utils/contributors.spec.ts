import { describe, expect, it } from 'vite-plus/test'
import { CONTRIBUTORS_OVERVIEW } from '~~/test/fixtures/contributors'
import {
  getContributorRecords,
  getNewcomers,
  matchesLogin,
  rankContributors,
} from '~/utils/contributors'

const { contributors, totals } = CONTRIBUTORS_OVERVIEW

describe('rankContributors', () => {
  it('keeps the overall order without a kind', () => {
    expect(rankContributors(contributors, null).map(entry => entry.contributor.login)).toEqual([
      'octo-ada',
      'octo-grace',
      'octo-linus',
    ])
  })

  it('ranks one kind and leaves out people without points in it', () => {
    expect(
      rankContributors(contributors, 'fixes').map(({ contributor, points, position }) => [
        position,
        contributor.login,
        points,
      ]),
    ).toEqual([
      [1, 'octo-grace', 25],
      [2, 'octo-ada', 15],
    ])
  })
})

describe('getContributorRecords', () => {
  it('gives a tie to the higher ranked contributor', () => {
    const records = getContributorRecords(contributors)

    expect(records.find(({ id }) => id === 'features')).toMatchObject({
      contributor: { login: 'octo-ada' },
      value: 2,
    })
  })

  it('skips records nobody holds', () => {
    expect(getContributorRecords([])).toEqual([])
  })
})

describe('getNewcomers', () => {
  it('returns people who started in the last four weeks', () => {
    expect(getNewcomers(contributors, totals.length).map(({ login }) => login)).toEqual([
      'octo-linus',
    ])
  })
})

describe('matchesLogin', () => {
  it('ignores case, spaces and a leading @', () => {
    expect(matchesLogin('trueberryless', ' @TrueBerry ')).toBe(true)
    expect(matchesLogin('trueberryless', 'berries')).toBe(false)
  })
})
