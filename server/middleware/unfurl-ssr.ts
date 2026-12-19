import type { NormalizedRouteRules } from 'nitro/types'
import { serverFetch } from 'nitro'
import { defineEventHandler, getRequestHeader, getRouteRules } from 'nuxt/server'
import { isClientOnlyRoute, isUnfurlUserAgent } from '#shared/utils/unfurl'

/**
 * Client-only pages get the prerendered shell for browsers, and a server-rendered
 * head (no scripts, no app chrome) for link preview bots.
 */
export default defineEventHandler(async event => {
  if (!isClientOnlyRoute(event.url.pathname)) return

  if (!isUnfurlUserAgent(getRequestHeader(event, 'user-agent'))) {
    const shell = await serverFetch('/_spa.html')
    const headers = new Headers(shell.headers)
    headers.set('x-robots-tag', 'noindex')
    return new Response(shell.body, { status: shell.status, headers })
  }

  const routeRules = getRouteRules(event)
  event.context.routeRules = {
    ...routeRules,
    noScripts: true,
  } as unknown as NormalizedRouteRules
  event.context.unfurl = true
})

declare module 'h3' {
  interface H3EventContext {
    unfurl?: boolean
  }
}
