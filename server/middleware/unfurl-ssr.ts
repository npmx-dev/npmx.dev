import { defineHandler, getRequestHeader, getRouteRules } from 'nuxt/server'
import { isClientOnlyRoute, isUnfurlUserAgent } from '#shared/utils/unfurl'

/**
 * Server-render client-only pages for link preview bots, so shared links get meta tags.
 * The response is only read for its head, so it skips scripts and the app chrome.
 */
export default defineHandler(event => {
  if (!isClientOnlyRoute(event.url.pathname)) {
    return
  }
  const routeRules = getRouteRules(event)
  if (isUnfurlUserAgent(getRequestHeader(event, 'user-agent'))) {
    event.context.routeRules = { ...routeRules, ssr: true, noScripts: true }
    event.context.unfurl = true
  } else {
    event.context.routeRules = { ...routeRules, ssr: false }
  }
})
