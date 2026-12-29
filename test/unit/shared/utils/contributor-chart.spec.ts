import type { ActivityEntry } from '#shared/types/contributors'
import { describe, expect, it } from 'vite-plus/test'
import { getActivityBars, mergeActivity } from '#shared/utils/contributor-chart'

const WEEKS: ActivityEntry[] = [
  [0, 50, 50, 0, 0],
  [2, 0, 0, 0, 1],
]

describe('getActivityBars', () => {
  it('stacks kinds and scales to the busiest week', () => {
    const [first] = getActivityBars(WEEKS, { gap: 0, height: 40, weekCount: 4, width: 100 })

    expect(first).toEqual({
      segments: [
        { height: 20, kind: 'features', y: 20 },
        { height: 20, kind: 'fixes', y: 0 },
      ],
      week: 0,
      width: 25,
      x: 0,
    })
  })

  it('keeps quiet weeks visible', () => {
    const bars = getActivityBars(WEEKS, { height: 40, weekCount: 4, width: 100 })

    expect(bars[1]?.segments[0]?.height).toBe(2)
  })

  it('shows a single kind', () => {
    const bars = getActivityBars(WEEKS, { height: 40, kind: 'fixes', weekCount: 4, width: 100 })

    expect(bars).toHaveLength(1)
    expect(bars[0]?.segments).toEqual([{ height: 40, kind: 'fixes', y: 0 }])
  })

  it('returns no bars without activity', () => {
    expect(getActivityBars([], { height: 40, weekCount: 4, width: 100 })).toEqual([])
  })
})

describe('mergeActivity', () => {
  it('adds up contributors and fills the gaps', () => {
    expect(mergeActivity([...WEEKS, [2, 10, 0, 0, 0]], 3)).toEqual([
      [0, 50, 50, 0, 0],
      [1, 0, 0, 0, 0],
      [2, 10, 0, 0, 1],
    ])
  })
})
