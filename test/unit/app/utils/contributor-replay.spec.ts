import type { ActivityEntry } from '#shared/types/contributors'
import { describe, expect, it } from 'vite-plus/test'
import { getReplayElapsed, getReplayPosition, getReplayTimes } from '~/utils/contributor-replay'

/** Three quiet days, a start, an explosion around day 10 and a long calm period. */
const DAYS: ActivityEntry[] = Array.from({ length: 200 }, (_, day) => {
  if (day < 3) return [day, 0, 0, 0, 0]
  return [day, day >= 8 && day <= 12 ? 5000 : 10, 0, 0, 20]
})

function getLengths(times: number[]) {
  return times.map((end, day) => end - (times[day - 1] ?? 0))
}

describe('getReplayTimes', () => {
  const times = getReplayTimes(DAYS, null, 30_000)
  const lengths = getLengths(times)

  it('fills the whole duration', () => {
    expect(times.at(-1)).toBeCloseTo(30_000)
  })

  it('skips the days before the first activity', () => {
    expect(times.slice(0, 3)).toEqual([0, 0, 0])
  })

  it('starts in slow motion and only ever speeds up', () => {
    const activeLengths = lengths.slice(3)

    for (const [index, length] of activeLengths.entries()) {
      expect(length).toBeLessThanOrEqual((activeLengths[index - 1] ?? Infinity) + 1e-6)
    }
    expect(activeLengths[0]! / activeLengths.at(-1)!).toBeGreaterThan(10)
  })

  it('follows a single kind of contribution', () => {
    const [first, ...rest] = getLengths(getReplayTimes(DAYS, 'community', 30_000)).slice(3)

    expect(Math.max(...rest)).toBeLessThanOrEqual(first! + 1e-6)
    expect(first! / rest.at(-1)!).toBeLessThan(2)
  })

  it('has nothing to replay without activity', () => {
    expect(getReplayTimes([[0, 0, 0, 0, 0]], null, 30_000)).toEqual([0])
  })
})

describe('getReplayPosition', () => {
  const times = [0, 100, 300]

  it('moves continuously and stops at the last day', () => {
    expect(getReplayPosition(times, 0)).toBe(0)
    expect(getReplayPosition(times, 50)).toBe(0.5)
    expect(getReplayPosition(times, 200)).toBe(1.5)
    expect(getReplayPosition(times, 9999)).toBe(2)
  })

  it('never starts before the first day', () => {
    expect(getReplayPosition([100, 300], 0)).toBe(0)
    expect(getReplayPosition([100, 300], 50)).toBe(0)
    expect(getReplayPosition([100, 300], 200)).toBe(0.5)
  })

  it('can be turned back into a point in time', () => {
    for (const elapsed of [0, 50, 100, 200]) {
      expect(getReplayElapsed(times, getReplayPosition(times, elapsed))).toBeCloseTo(elapsed)
    }
  })
})
