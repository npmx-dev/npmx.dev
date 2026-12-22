import type { HTTPEvent } from 'nitro/h3'
import type { RepoRef } from '#shared/utils/git-providers'
import { getQuery, getRouterParam } from 'nitro/h3'
import { createError } from 'nuxt/server'
import * as v from 'valibot'
import { validateHostWithValibot } from '#server/utils/changelog/validateHost'
import { isProviderId, providerNeedsHost } from '#shared/utils/git-providers'

/** Reads the raw `owner` router param and decodes it once (h3 v2 preserves `%2F`). */
export function getOwnerParam(event: HTTPEvent): string | undefined {
  const raw = getRouterParam(event, 'owner')
  if (!raw) return raw
  try {
    return decodeURIComponent(raw)
  } catch {
    throw createError({ status: 400, statusText: 'Invalid owner parameter.' })
  }
}

/** Reads and validates the provider, owner, repo and optional host of a repo route. */
export function getRepoRef(event: HTTPEvent): RepoRef {
  const provider = getRouterParam(event, 'provider')
  if (!isProviderId(provider)) {
    throw createError({ status: 400, statusText: 'Unknown git provider.' })
  }

  const owner = getOwnerParam(event)
  const repo = getRouterParam(event, 'repo')
  if (!owner || !repo) {
    throw createError({
      status: 400,
      statusText: 'Owner and repo are required parameters.',
    })
  }

  const parsed = v.safeParse(v.object({ host: validateHostWithValibot(provider) }), getQuery(event))
  if (!parsed.success) {
    throw createError({ status: 400, statusText: 'Invalid repository host.' })
  }

  const host = providerNeedsHost(provider) ? parsed.output.host || undefined : undefined
  return { provider, owner, repo, ...(host ? { host } : {}) }
}

/** Cache key for a repo route, including the provider and any self-hosted instance. */
export function repoCacheKey(event: HTTPEvent): string {
  const { provider, owner, repo, host } = getRepoRef(event)
  return `${provider}:${owner}/${repo}${host ? `@${host}` : ''}`
}
