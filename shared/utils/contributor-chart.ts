import type { ContributionKind, ActivityEntry } from '#shared/types/contributors'
import { CONTRIBUTION_KINDS, getPoints } from '#shared/utils/contributor-stats'

interface ActivitySegment {
  height: number
  kind: ContributionKind
  y: number
}

export interface ActivityBar {
  segments: ActivitySegment[]
  week: number
  width: number
  x: number
}

interface ActivityChartOptions {
  /** Space between two bars, as a share of the room one week has. */
  gap?: number
  height: number
  kind?: ContributionKind | null
  /** Bars with any activity are at least this tall, so quiet weeks stay visible. */
  minHeight?: number
  weekCount: number
  width: number
}

/** Lays out one stacked bar per week, scaled to the busiest one. */
export function getActivityBars(
  weeks: ActivityEntry[],
  { gap = 0.25, height, kind = null, minHeight = 2, weekCount, width }: ActivityChartOptions,
): ActivityBar[] {
  const step = width / Math.max(weekCount, 1)
  const maxPoints = Math.max(...weeks.map(week => getPoints([week], kind)), 0)
  if (maxPoints === 0) return []

  return weeks.flatMap(week => {
    const points = getPoints([week], kind)
    if (points === 0) return []

    const barHeight = Math.max((points / maxPoints) * height, minHeight)
    let y = height
    const segments = (kind ? [kind] : CONTRIBUTION_KINDS).flatMap(segmentKind => {
      const segmentHeight = (getPoints([week], segmentKind) / points) * barHeight
      if (segmentHeight === 0) return []

      y -= segmentHeight
      return [{ height: segmentHeight, kind: segmentKind, y }]
    })

    return [{ segments, week: week[0], width: step * (1 - gap), x: (week[0] + gap / 2) * step }]
  })
}

/** Adds up the activity of several people into one list without gaps. */
export function mergeActivity(entries: ActivityEntry[], count: number): ActivityEntry[] {
  const merged = Array.from({ length: count }, (_, index): ActivityEntry => [index, 0, 0, 0, 0])

  for (const [index, features, fixes, upkeep, community] of entries) {
    const entry = merged[index]
    if (!entry) continue
    entry[1] += features
    entry[2] += fixes
    entry[3] += upkeep
    entry[4] += community
  }

  return merged
}
