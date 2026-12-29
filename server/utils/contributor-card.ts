import type { ContributorProfile, ContributorsOverview } from '#shared/types/contributors'
import type { ProudStat, ProudStatId } from '#shared/utils/contributor-stats'
import { Buffer } from 'node:buffer'
import { createCrowd, getCrowdStyles } from '#shared/utils/contributor-crowd'
import { formatJoined, getProudStats, PROUD_STATS } from '#shared/utils/contributor-stats'

const CARD_WIDTH = 480
const CARD_HEIGHT = 160
const BLOOM_WIDTH = 200
const BLOOM_HEIGHT = 132
const LOGIN_WIDTH = 168
const LOGIN_MAX_SIZE = 19
const LOGIN_MIN_SIZE = 11
const MONO_CHARACTER_RATIO = 0.61
const AVATAR_TIMEOUT_MS = 3000
const MAX_PROUD_STATS = 3
const SUMMARY_MAX_LENGTH = 36

const PROUD_STAT_LABELS: Record<ProudStatId, [singular: string, plural: string]> = {
  chores: ['chore', 'chores'],
  comments: ['comment', 'comments'],
  commits: ['commit', 'commits'],
  docs: ['docs PR', 'docs PRs'],
  features: ['feature', 'features'],
  fixes: ['fix', 'fixes'],
  issues: ['issue', 'issues'],
  reactions: ['reaction', 'reactions'],
  streak: ['week in a row', 'weeks in a row'],
}

const numberFormatter = new Intl.NumberFormat('en-US')

export async function fetchAvatarDataUri(userId: number): Promise<string | null> {
  try {
    const response = await fetch(`https://avatars.githubusercontent.com/u/${userId}?s=128&v=4`, {
      signal: AbortSignal.timeout(AVATAR_TIMEOUT_MS),
    })
    const contentType = response.headers.get('content-type')
    if (!response.ok || !contentType?.startsWith('image/')) return null

    const image = Buffer.from(await response.arrayBuffer())
    return `data:${contentType};base64,${image.toString('base64')}`
  } catch {
    return null
  }
}

/** Shows someone among everyone else who helped, which looks the same for one comment or many. */
export function createContributorCard(
  overview: ContributorsOverview,
  { contributor, joinOrder, startDate }: Omit<ContributorProfile, 'highlights'>,
  avatar: string | null,
): string {
  const { joinedAt, login } = contributor
  const joined = formatJoined(joinOrder, startDate, joinedAt)
  const summary = getSummary(getProudStats(overview.contributors, contributor))
  const name = getDisplayName(login)
  const crowd = createCrowd(overview.contributors, login, {
    height: BLOOM_HEIGHT,
    width: BLOOM_WIDTH,
  })

  const picture = avatar
    ? `<image href="${avatar}" x="24" y="24" width="52" height="52" clip-path="url(#avatar)"/>`
    : `<circle class="empty" cx="50" cy="50" r="26"/>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-labelledby="title">`,
    `<title id="title">${login} helps build npmx: ${joined}, ${summary}</title>`,
    `<style>${getCardStyles()}</style>`,
    `<defs><clipPath id="avatar"><circle cx="50" cy="50" r="26"/></clipPath></defs>`,
    `<rect class="card" x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="${CARD_HEIGHT - 1}" rx="12"/>`,
    picture,
    `<text class="login" x="88" y="46" style="font-size:${name.size}px">${name.text}</text>`,
    `<text class="muted" x="88" y="66">helps build npmx</text>`,
    `<text class="joined" x="24" y="110">${joined}</text>`,
    `<text class="muted" x="24" y="131">${summary}</text>`,
    `<g transform="translate(${CARD_WIDTH - BLOOM_WIDTH / 2 - 14} ${CARD_HEIGHT / 2})">${crowd}</g>`,
    `</svg>`,
  ].join('')
}

/** The proudest stats that fit on one line. */
function getSummary(stats: ProudStat[]): string {
  const chosen: ProudStat[] = []
  for (const stat of stats) {
    const isFitting = toSummary([...chosen, stat]).length <= SUMMARY_MAX_LENGTH
    if (chosen.length < MAX_PROUD_STATS && isFitting) chosen.push(stat)
  }

  return toSummary(chosen)
}

function toSummary(stats: ProudStat[]): string {
  return PROUD_STATS.flatMap(({ id }) => stats.filter(stat => stat.id === id))
    .map(({ amount, id }) => {
      const [singular, plural] = PROUD_STAT_LABELS[id]
      return `${numberFormatter.format(amount)} ${amount === 1 ? singular : plural}`
    })
    .join(' · ')
}

/** Shrinks long names to fit next to the bloom, and shortens the very longest. */
function getDisplayName(login: string): { size: number; text: string } {
  const maxLength = Math.floor(LOGIN_WIDTH / (LOGIN_MIN_SIZE * MONO_CHARACTER_RATIO))
  const text = login.length > maxLength ? `${login.slice(0, maxLength - 1)}…` : login
  const size = Math.min(LOGIN_WIDTH / (text.length * MONO_CHARACTER_RATIO), LOGIN_MAX_SIZE)

  return { size: round(size), text }
}

function getCardStyles(): string {
  return [
    `.card{fill:#fff;stroke:#d0d0d0}`,
    `.empty{fill:#d0d0d0}`,
    `.login{fill:#0a0a0a;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-weight:600}`,
    `.joined,.muted{font:12.5px system-ui,-apple-system,Segoe UI,Helvetica,Arial,sans-serif}`,
    `.joined{fill:#0a0a0a}`,
    `.muted{fill:#505050}`,
    getCrowdStyles('light'),
    `@media (prefers-color-scheme:dark){`,
    `.card{fill:#101010;stroke:#2a2a2a}`,
    `.empty{fill:#2a2a2a}`,
    `.login,.joined{fill:#fafafa}`,
    `.muted{fill:#b8b8b8}`,
    getCrowdStyles('dark'),
    `}`,
  ].join('')
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}
