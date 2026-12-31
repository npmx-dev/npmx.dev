import type { ForgeProvider, Repo } from 'forges'
import type { RequestEvent } from 'nuxt/server'
import type { Contribution, ContributorProfile } from '#shared/types/contributors'
import { ForgeApiError } from 'forges'
import { defineCachedFunction } from 'nitro/cache'
import { useKV } from 'nitro/kv'
import { createError, useRuntimeConfig } from 'nuxt/server'
import * as v from 'valibot'
import { getSampleStats, shouldUseSampleStats } from '#server/utils/contributor-sample'
import {
  CACHE_MAX_AGE_ONE_HOUR,
  CONTRIBUTOR_STATS_STORAGE_BASE,
  ERROR_CONTRIBUTOR_NOT_FOUND,
  ERROR_CONTRIBUTOR_STATS_FAILED,
} from '#shared/utils/constants'
import {
  buildContributorStats,
  getCommitKind,
  getContributorProfile,
  getPullRequestType,
  HELPFUL_COMMENTS_THRESHOLD,
  HELPFUL_REACTIONS_THRESHOLD,
  isBotLogin,
} from '#shared/utils/contributor-stats'
import { createForgeProvider } from '#shared/utils/forges'

/** Stored stats outlive a deployment, so this has to change whenever their shape does. */
export const CONTRIBUTOR_STATS_VERSION = 2

const ORG = 'npmx-dev'
const PAGE_SIZE = 100
const PAGES_AT_ONCE = 10
/** Vercel stops a function after 300 seconds. */
const MAX_COLLECT_SECONDS = 240
const NEXT_PAGE_RE = /rel="next"/
const NEXT_URL_RE = /<([^<>]+)>; rel="next"/
const PULL_REQUEST_COMMIT_RE = /^Merge pull request |\(#\d+\)$/
const EMPTY_REPOSITORY_STATUS = 409

const UserSchema = v.nullish(v.object({ id: v.number(), login: v.string(), type: v.string() }))
const ReactionsSchema = v.optional(v.object({ total_count: v.number() }))

export const GitHubThreadsSchema = v.array(
  v.object({
    comments: v.number(),
    created_at: v.string(),
    html_url: v.string(),
    labels: v.array(v.object({ name: v.string() })),
    node_id: v.string(),
    pull_request: v.optional(v.object({ merged_at: v.nullish(v.string()) })),
    reactions: ReactionsSchema,
    state_reason: v.nullish(v.string()),
    title: v.string(),
    user: UserSchema,
  }),
)

export const GitHubCommentsSchema = v.array(
  v.object({
    created_at: v.string(),
    html_url: v.string(),
    node_id: v.string(),
    reactions: ReactionsSchema,
    user: UserSchema,
  }),
)

export const GitHubCommitsSchema = v.array(
  v.object({
    author: UserSchema,
    commit: v.object({ committer: v.object({ date: v.string() }), message: v.string() }),
    html_url: v.string(),
    node_id: v.string(),
    parents: v.array(v.unknown()),
  }),
)

type GitHubCommit = v.InferOutput<typeof GitHubCommitsSchema>[number]
type GitHubThread = v.InferOutput<typeof GitHubThreadsSchema>[number]
type GitHubComment = v.InferOutput<typeof GitHubCommentsSchema>[number]

interface ContributionsPage {
  contributions: Contribution[]
  hasNext: boolean
}

type Direction = 'asc' | 'desc'

interface ThreadsPage {
  contributions: Contribution[]
  /** Leads to the next page. */
  cursor: string | null
  isLast: boolean
  /** Identifies every thread of the page, also those that are not counted. */
  keys: string[]
}

type StoredValue = Parameters<ReturnType<typeof useKV>['setItem']>[1]

/** Every server reads the same stats, so numbers stay the same from one page to the next. */
const sharedStorage = {
  get: async <T>(key: string) =>
    (await useKV(CONTRIBUTOR_STATS_STORAGE_BASE).getItem(key)) as T | null,
  set: <T>(key: string, value: T) =>
    useKV(CONTRIBUTOR_STATS_STORAGE_BASE).setItem(key, value as StoredValue),
}

export async function getContributorStats(event: RequestEvent) {
  return shouldUseSampleStats() ? getSampleStats() : getStoredStats(event)
}

const getStoredStats = defineCachedFunction(
  // The event keeps the server running while the stats are refreshed in the background.
  async (_event: RequestEvent) => {
    const provider = await getProvider()
    const contributions: Contribution[] = []

    for await (const repo of provider.repos.byOwner(
      { forge: 'github', instance: 'github.com', owner: ORG, name: '', kind: 'namespace' },
      { visibility: 'public', perPage: PAGE_SIZE },
    )) {
      if (!isActiveSource(repo)) continue
      const { name } = repo.ref
      const lists = await Promise.all([
        collectThreads((direction, cursor) => fetchThreads(name, direction, cursor)),
        collectPages(page => fetchComments(name, page)),
        collectPages(page => fetchCommits(name, page)),
      ])
      contributions.push(...lists.flat())
    }

    if (contributions.length === 0) {
      throw createError({ status: 502, message: ERROR_CONTRIBUTOR_STATS_FAILED })
    }

    return buildContributorStats(contributions)
  },
  {
    maxAge: CACHE_MAX_AGE_ONE_HOUR,
    maxResolveTime: MAX_COLLECT_SECONDS,
    swr: true,
    name: 'contributor-stats',
    getKey: () => `v${CONTRIBUTOR_STATS_VERSION}`,
    storage: sharedStorage,
  },
)

export async function fetchContributorProfile(
  event: RequestEvent,
  username: string,
): Promise<ContributorProfile> {
  const { highlights, overview } = await getContributorStats(event)
  const profile = getContributorProfile(overview, username)
  const contributorHighlights = highlights[username.toLowerCase()]

  if (!profile || !contributorHighlights) {
    throw createError({ status: 404, message: ERROR_CONTRIBUTOR_NOT_FOUND })
  }

  return { ...profile, highlights: contributorHighlights }
}

/** Reads ahead until a page is the last one. */
export async function collectPages(
  fetchPage: (page: number) => Promise<ContributionsPage>,
): Promise<Contribution[]> {
  const pages = [await fetchPage(1)]

  while (pages.every(page => page.hasNext)) {
    const nextPages = Array.from({ length: PAGES_AT_ONCE }, (_, index) => pages.length + index + 1)
    pages.push(...(await Promise.all(nextPages.map(fetchPage))))
  }

  return pages.flatMap(page => page.contributions)
}

/**
 * GitHub only lists many issues with cursors, which can't be read ahead. So this starts at both
 * ends and stops where they meet, which can return some threads twice.
 */
export async function collectThreads(
  fetchPage: (direction: Direction, cursor: string | null) => Promise<ThreadsPage>,
): Promise<Contribution[]> {
  let [oldest, newest] = await Promise.all([fetchPage('asc', null), fetchPage('desc', null)])
  const contributions = [...oldest.contributions, ...newest.contributions]
  const newestKeys = new Set(newest.keys)

  while (!oldest.isLast && !newest.isLast && !newestKeys.has(oldest.keys.at(-1) ?? '')) {
    if (!oldest.cursor || !newest.cursor) {
      throw createError({ status: 502, message: ERROR_CONTRIBUTOR_STATS_FAILED })
    }

    ;[oldest, newest] = await Promise.all([
      fetchPage('asc', oldest.cursor),
      fetchPage('desc', newest.cursor),
    ])
    contributions.push(...oldest.contributions, ...newest.contributions)
    for (const key of newest.keys) newestKeys.add(key)
  }

  return contributions
}

export function getNextCursor(link: string | null): string | null {
  const url = link?.match(NEXT_URL_RE)?.[1]
  return url ? new URL(url).searchParams.get('after') : null
}

export function threadToContribution(thread: GitHubThread): Contribution | null {
  const { pull_request: pullRequest, title, user } = thread
  if (!isPerson(user)) return null

  const reactions = thread.reactions?.total_count ?? 0
  const base = {
    key: thread.node_id,
    login: user.login,
    reactions,
    title,
    url: thread.html_url,
    userId: user.id,
  }

  if (!pullRequest) {
    const helpful =
      thread.state_reason === 'completed' ||
      reactions >= HELPFUL_REACTIONS_THRESHOLD ||
      thread.comments >= HELPFUL_COMMENTS_THRESHOLD
    return { ...base, date: thread.created_at, helpful, type: 'issue' }
  }

  if (!pullRequest.merged_at) {
    return { ...base, date: thread.created_at, helpful: false, type: 'unmerged_pull_request' }
  }

  const labels = thread.labels.map(label => label.name)
  return {
    ...base,
    date: pullRequest.merged_at,
    helpful: false,
    type: getPullRequestType(title, labels),
  }
}

export function commentToContribution(comment: GitHubComment): Contribution | null {
  const { user } = comment
  if (!isPerson(user)) return null

  const reactions = comment.reactions?.total_count ?? 0
  return {
    date: comment.created_at,
    helpful: reactions >= HELPFUL_REACTIONS_THRESHOLD,
    key: comment.node_id,
    login: user.login,
    reactions,
    title: null,
    type: 'comment',
    url: comment.html_url,
    userId: user.id,
  }
}

/** Only commits that were pushed directly, since the others are counted as pull requests. */
export function commitToContribution({
  author,
  commit,
  html_url: url,
  node_id: key,
  parents,
}: GitHubCommit): Contribution | null {
  const [title = ''] = commit.message.split('\n')
  if (!isPerson(author) || parents.length > 1 || PULL_REQUEST_COMMIT_RE.test(title)) return null

  return {
    date: commit.committer.date,
    helpful: false,
    key,
    kind: getCommitKind(title),
    login: author.login,
    reactions: 0,
    title,
    type: 'commit',
    url,
    userId: author.id,
  }
}

async function getProvider(): Promise<ForgeProvider> {
  const token = useRuntimeConfig().github.orgToken

  // Anonymous requests run into GitHub's rate limit long before every page is read.
  if (!token && !import.meta.test) {
    throw createError({ status: 503, message: ERROR_CONTRIBUTOR_STATS_FAILED })
  }

  const provider = await createForgeProvider(
    { provider: 'github', owner: ORG, repo: 'npmx.dev' },
    { token },
  )
  if (!provider) throw createError({ status: 500, message: ERROR_CONTRIBUTOR_STATS_FAILED })

  return provider
}

async function fetchThreads(
  repo: string,
  direction: Direction,
  cursor: string | null,
): Promise<ThreadsPage> {
  const { data, headers } = await request(repo, 'issues', {
    direction,
    ...(cursor ? { after: cursor } : {}),
  })
  const threads = parsePage(GitHubThreadsSchema, data)
  const nextCursor = getNextCursor(headers.get('link'))

  return {
    contributions: threads.map(threadToContribution).filter(item => item !== null),
    cursor: nextCursor,
    isLast: !nextCursor && threads.length < PAGE_SIZE,
    keys: threads.map(thread => thread.node_id),
  }
}

async function fetchComments(repo: string, page: number): Promise<ContributionsPage> {
  const { data, hasNext } = await requestPage(repo, 'issues/comments', page)
  const contributions = parsePage(GitHubCommentsSchema, data).map(commentToContribution)

  return { contributions: contributions.filter(item => item !== null), hasNext }
}

async function fetchCommits(repo: string, page: number): Promise<ContributionsPage> {
  try {
    const { data, hasNext } = await requestPage(repo, 'commits', page)
    const contributions = parsePage(GitHubCommitsSchema, data).map(commitToContribution)

    return { contributions: contributions.filter(item => item !== null), hasNext }
  } catch (error) {
    if (error instanceof ForgeApiError && error.status === EMPTY_REPOSITORY_STATUS) {
      return { contributions: [], hasNext: false }
    }
    throw error
  }
}

/** An unexpected response is GitHub's fault, while a plain validation error counts as a bad request. */
export function parsePage<Schema extends v.GenericSchema>(
  schema: Schema,
  data: unknown,
): v.InferOutput<Schema> {
  const result = v.safeParse(schema, data)
  if (!result.success) {
    throw createError({ status: 502, message: ERROR_CONTRIBUTOR_STATS_FAILED })
  }

  return result.output
}

async function request(repo: string, path: string, query: Record<string, number | string>) {
  const provider = await getProvider()
  return provider.request<unknown[]>('GET', `/repos/${ORG}/${repo}/${path}`, {
    query: { per_page: PAGE_SIZE, sort: 'created', state: 'all', ...query },
  })
}

async function requestPage(repo: string, path: string, page: number) {
  const { data, headers } = await request(repo, path, { direction: 'asc', page })

  // A full page is never treated as the last one, so a missing header can't cut the stats short.
  const hasNext = NEXT_PAGE_RE.test(headers.get('link') ?? '') || data.length === PAGE_SIZE

  return { data, hasNext }
}

function isActiveSource(repo: Repo): boolean {
  return !repo.isFork && !repo.isArchived
}

function isPerson(user: v.InferOutput<typeof UserSchema>): user is NonNullable<typeof user> {
  return !!user && user.type !== 'Bot' && !isBotLogin(user.login)
}
