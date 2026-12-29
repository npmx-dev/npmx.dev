import type { ActivityEntry, ContributionKind } from '#shared/types/contributors'
import { getPoints } from '#shared/utils/contributor-stats'

const STEADY_SHARE = 0.1
const SMOOTHING_DAYS = 3
const ACCELERATION = 1.5

/**
 * When each day of a replay ends, in milliseconds. A day gets time in proportion to the busiest
 * period that is still to come, so the replay starts in slow motion and only ever speeds up.
 * Days before the first activity take no time.
 */
export function getReplayTimes(
  days: ActivityEntry[],
  kind: ContributionKind | null,
  duration: number,
): number[] {
  const points = days.map(day => getPoints([day], kind))
  const firstDay = points.findIndex(value => value > 0)
  if (firstDay === -1) return days.map(() => 0)

  const paces = days.map(() => 0)
  let busiestAhead = 0
  for (let day = days.length - 1; day >= firstDay; day--) {
    const nearby = points.slice(Math.max(day - SMOOTHING_DAYS, 0), day + SMOOTHING_DAYS + 1)
    const average = nearby.reduce((sum, value) => sum + value, 0) / nearby.length
    busiestAhead = Math.max(busiestAhead, average)
    paces[day] = busiestAhead ** ACCELERATION
  }

  const total = paces.reduce((sum, value) => sum + value, 0)
  const activeDays = days.length - firstDay

  let end = 0
  return paces.map((pace, day) => {
    if (day >= firstDay) {
      end += duration * (STEADY_SHARE / activeDays + (1 - STEADY_SHARE) * (pace / total))
    }
    return end
  })
}

/** The day a replay has reached. A fraction means that the next day is under way. */
export function getReplayPosition(times: number[], elapsed: number): number {
  const day = times.findIndex(end => end > elapsed)
  if (day === -1) return times.length - 1

  const start = times[day - 1] ?? 0
  return Math.max(day - 1 + (elapsed - start) / (times[day]! - start), 0)
}

export function getReplayElapsed(times: number[], position: number): number {
  const day = Math.floor(position)
  const start = times[day] ?? 0
  const end = times[day + 1] ?? start
  return start + (end - start) * (position - day)
}
