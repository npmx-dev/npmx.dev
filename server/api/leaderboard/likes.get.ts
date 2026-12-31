import type { LikesLeaderboardEntry } from '#shared/types/social'
import { defineHandler } from 'nuxt/server'
import { enrichLikesLeaderboardEntries, getLikesLeaderboard } from '#server/utils/likes-leaderboard'

export default defineHandler(async (event): Promise<LikesLeaderboardEntry[]> => {
  const leaderboardEntries = await getLikesLeaderboard(event)
  if (!leaderboardEntries) return []

  return await enrichLikesLeaderboardEntries(event, leaderboardEntries)
})
