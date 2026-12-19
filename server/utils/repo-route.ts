import type { RequestEvent } from 'nuxt/server'
import { createError, getQuery, getRouterParam } from 'nuxt/server'
import type { RepoRef } from '#shared/utils/git-providers'
import * as v from 'valibot'
import { isProviderId, providerNeedsHost } from '#shared/utils/git-providers'
import { validateHostWithValibot } from '#server/utils/changelog/validateHost'

/** Reads and validates the provider, owner, repo and optional host of a repo route. */
export function getRepoRef(event: RequestEvent): RepoRef {
  const provider = getRouterParam(event, 'provider')
  if (!isProviderId(provider)) {
    throw createError({ status: 400, statusText: 'Unknown git provider.' })
  }

  const owner = getRouterParam(event, 'owner', { decode: true })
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
export function repoCacheKey(event: RequestEvent): string {
  const { provider, owner, repo, host } = getRepoRef(event)
  return `${provider}:${owner}/${repo}${host ? `@${host}` : ''}`
}
