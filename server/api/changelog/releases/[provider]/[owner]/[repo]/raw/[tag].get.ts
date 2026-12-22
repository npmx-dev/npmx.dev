import type { ProviderId, RepoRef } from '~~/shared/utils/git-providers'
import { defineCachedHandler } from 'nitro/cache'
import { getQuery, getRouterParam } from 'nitro/h3'
import { createError } from 'nuxt/server'
import { $fetch } from 'ofetch'
import * as v from 'valibot'
import { validateHostWithValibot } from '~~/server/utils/changelog/validateHost'
import { getOwnerParam } from '~~/server/utils/repo-route'
import { GithubReleaseCollectionSchama } from '~~/shared/schemas/changelog/release'
import { ERROR_THROW_INCOMPLETE_PARAM } from '~~/shared/utils/constants'
import { createForgeProvider, toForgeRepoRef } from '~~/shared/utils/forges'

const TIMEOUT_MS = 15_000

export default defineCachedHandler(
  async event => {
    const provider = getRouterParam(event, 'provider') as ProviderId
    const repo = getRouterParam(event, 'repo')
    // A GitLab subgroup owner arrives encoded as one segment (`group%2Fsub`).
    const owner = getOwnerParam(event)
    let tag = getRouterParam(event, 'tag')

    const rawQuery = getQuery(event)
    const { host } = v.parse(v.object({ host: validateHostWithValibot(provider) }), rawQuery)

    if (!repo || !provider || !owner || !tag) {
      throw createError({
        status: 404,
        statusMessage: ERROR_THROW_INCOMPLETE_PARAM,
      })
    }
    // nuxt does decode a tag except for `/`
    tag = decodeURIComponent(tag)

    event.res.headers.set('content-type', 'text/markdown')

    try {
      // GitHub is read directly (with an ungh fallback) to stay clear of rate
      // limits; TODO(serhalp): use `forges` once it can read GitHub through ungh.
      if (provider === 'github') {
        return getMarkdownFromGithub(owner, repo, tag)
      }
      // No disconnect signal: a cached handler cannot tell a client leaving from
      // an SWR revalidation, and aborting would kill the refresh for everyone.
      return await getMarkdownViaForges(provider, owner, repo, tag, host || undefined)
    } catch (error) {
      handleApiError(error, {
        statusCode: 500,
        message: ERROR_CHANGELOG_RELEASES_FAILED,
      })
    }
  },
  {
    swr: true,
    allowQuery: ['host'],
    getKey: event => {
      const provider = getRouterParam(event, 'provider')
      const repo = getRouterParam(event, 'repo')
      const owner = getRouterParam(event, 'owner')
      const tag = getRouterParam(event, 'tag')
      const key = [`changelogRaw:v1:${provider}:${owner}:${repo}:${tag}`]

      const query = getQuery(event)

      if (typeof query.host == 'string') {
        key.push(query.host)
      }
      return key.join(':')
    },
    shouldBypassCache: () => import.meta.dev,
  },
)

async function getMarkdownFromGithub(owner: string, repo: string, tag: string) {
  // ungh cannot read a release by tag, so read it through `forges` and fall back
  // to the ungh releases list when GitHub refuses (most likely rate-limited).
  // https://github.com/unjs/ungh/pull/162
  const ref: RepoRef = { provider: 'github', owner, repo }

  try {
    const forgeProvider = await createForgeProvider(ref, { timeout: TIMEOUT_MS })
    if (forgeProvider?.can('releases.getByTag')) {
      const release = await forgeProvider.releases.getByTag(toForgeRepoRef(ref), tag)
      if (typeof release.body === 'string') {
        return release.body
      }
    }
  } catch {
    // fall back to ungh below
  }

  const responseUngh = await $fetch(`https://ungh.cc/repos/${owner}/${repo}/releases`, {
    headers: {
      'Accept': '*/*',
      'User-Agent': 'npmx.dev',
    },
    timeout: TIMEOUT_MS,
  })

  const { releases } = v.parse(GithubReleaseCollectionSchama, responseUngh)

  for (const release of releases) {
    if (release.tag == tag) {
      return release.markdown
    }
  }

  throw createError({
    status: 404,
    statusMessage: ERROR_CHANGELOG_NOT_FOUND,
  })
}

/** Release markdown for every provider `forges` covers. */
async function getMarkdownViaForges(
  provider: ProviderId,
  owner: string,
  repo: string,
  tag: string,
  host?: string,
) {
  const ref: RepoRef = { provider, owner, repo, host }
  const forgeProvider = await createForgeProvider(ref, { timeout: TIMEOUT_MS })
  if (!forgeProvider?.can('releases.getByTag')) {
    throw createError({
      status: 404,
      statusMessage: ERROR_CHANGELOG_NOT_FOUND,
    })
  }

  const release = await forgeProvider.releases.getByTag(toForgeRepoRef(ref), tag)
  return release.body ?? ''
}
