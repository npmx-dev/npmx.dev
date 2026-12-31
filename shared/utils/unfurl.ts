/** Route rule patterns rendered client-side only, except for link preview bots. */
export const CLIENT_ONLY_ROUTES = [
  '/package-code/**',
  '/package/code/:name/v/**',
  '/package/code/:org/:name/v/**',
  '/package-docs/**',
  '/docs/:path/**',
  '/package/docs/:name/v/**',
  '/package/docs/:org/:name/v/**',
  '/package-changelog/**',
  '/changelog/:name/**',
]

export function routeToVercelSrc(route: string) {
  const src = route
    .split('/')
    .filter(Boolean)
    .map(segment => {
      if (segment === '**') return '(?:/.*)?'
      if (segment.startsWith(':')) return '/[^/]+'
      return '/' + segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    })
    .join('')
  return `^${src}$`
}

const CLIENT_ONLY_ROUTE_RES = CLIENT_ONLY_ROUTES.map(route => new RegExp(routeToVercelSrc(route)))

export function isClientOnlyRoute(pathname: string): boolean {
  return CLIENT_ONLY_ROUTE_RES.some(re => re.test(pathname))
}

/** User agent tokens of link preview bots, which need server-rendered meta tags. */
const UNFURL_USER_AGENT_TOKENS = [
  'Slackbot',
  'Discordbot',
  'Twitterbot',
  'facebookexternalhit',
  'LinkedInBot',
  'TelegramBot',
  'WhatsApp',
  'Mastodon',
  'Cardyb',
  'redditbot',
  'SkypeUriPreview',
  'MicrosoftPreview',
  'Iframely',
  'Embedly',
  'embedly',
]

/** Matches the whole user agent header of a link preview bot. */
export const UNFURL_USER_AGENT_PATTERN = `.*(?:${UNFURL_USER_AGENT_TOKENS.join('|')}).*`

const UNFURL_USER_AGENT_RE = new RegExp(`^${UNFURL_USER_AGENT_PATTERN}$`)

export function isUnfurlUserAgent(userAgent: string | undefined): boolean {
  return !!userAgent && UNFURL_USER_AGENT_RE.test(userAgent)
}
