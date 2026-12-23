import { defineHandler, getRouteRules, sendRedirect } from 'nuxt/server'

/**
 * Redirect legacy/shorthand URLs to canonical paths.
 *
 * Handled here:
 * - /@org/pkg or /pkg           → /package/@org/pkg or /package/pkg
 * - /@org/pkg/v/ver or /pkg@ver → /package/@org/pkg/v/ver or /package/pkg/v/ver
 * - /@org                       → /org/org
 *
 * Handled via route aliases (not here):
 * - /package/code/* → /package-code/*
 * - /code/*         → /package-code/*
 * - /package/docs/* → /package-docs/*
 * - /docs/*         → /package-docs/*
 */
const pages = [
  '/oauth-client-metadata.json',
  '/200.html',
  '/opensearch.xml',
  '/about',
  '/accessibility',
  '/blog',
  '/brand',
  '/compare',
  '/noodles',
  '/sponsors',
  '/org',
  '/package',
  '/package-changelog',
  '/package-code',
  '/package-docs',
  '/pds',
  '/privacy',
  '/search',
  '/settings',
  '/tools',
  '/translation-status',
  '/recharging',
  '/manifest.webmanifest',
  '/npmx-sw-classic.js',
  '/npmx-sw-module.js',
]

const cacheControl = 's-maxage=3600, stale-while-revalidate=36000'

export default defineHandler(async event => {
  const path = event.url.pathname || '/'
  const query = event.url.search.slice(1)

  if (path.startsWith('/workbox-classic-') || path.startsWith('/workbox-module-')) {
    return
  }

  if (query) {
    const params = new URLSearchParams(query)

    switch (params.get('activeTab')) {
      case 'versions': {
        // /package/name?activeTab=versions → /package/name/versions
        // /package/@scope/name?activeTab=versions → /package/@scope/name/versions

        const pkgPathMatch = path.match(/^\/package\/((?:@[^/]+\/)?[^/]+)$/)
        if (pkgPathMatch) {
          params.delete('activeTab')
          const remaining = params.toString()
          event.res.headers.set('cache-control', cacheControl)
          return sendRedirect(
            event,
            `/package/${pkgPathMatch[1]}/versions` + (remaining ? '?' + remaining : ''),
            301,
          )
        }
        break
      }
      case 'code': {
        // /package/name/v/version?activeTab=code → /package-code/name/v/version
        // /package/@scope/name/v/version?activeTab=code → /package-code/@scope/name/v/version

        const pkgVersionPathMatch = path.match(/^\/package\/((?:@[^/]+\/)?[^/]+)\/v\/([^/]+)$/)
        if (pkgVersionPathMatch) {
          const [, packageName, version] = pkgVersionPathMatch
          params.delete('activeTab')
          const remaining = params.toString()
          event.res.headers.set('cache-control', cacheControl)
          return sendRedirect(
            event,
            `/package-code/${packageName}/v/${version}` + (remaining ? '?' + remaining : ''),
            308,
          )
        }

        // /package/name?activeTab=code → /package-code/name/v/<latest-version>
        // /package/@scope/name?activeTab=code → /package-code/@scope/name/v/<latest-version>

        const pkgPathMatch = path.match(/^\/package\/((?:@[^/]+\/)?[^/]+)$/)
        const packageName = pkgPathMatch?.[1]
        if (packageName) {
          const latestVersion = await fetchLatestVersion(packageName)
          if (latestVersion) {
            params.delete('activeTab')
            const remaining = params.toString()
            event.res.headers.set('cache-control', cacheControl)
            return sendRedirect(
              event,
              `/package-code/${packageName}/v/${latestVersion}` +
                (remaining ? '?' + remaining : ''),
              302, // 302 as the latest version may change over time causing the redirect to change
            )
          }
        }
        break
      }
    }
  }

  const routeRules = getRouteRules(event)
  if (
    Object.keys(routeRules).some(key => key !== 'headers' && key !== 'ssr') ||
    routeRules.ssr === false
  ) {
    return
  }

  // username
  if (path.startsWith('/~') || path.startsWith('/_')) {
    return
  }

  if (pages.some(page => path === page || path.startsWith(page + '/'))) {
    return
  }

  // /@org/pkg or /pkg → /package/org/pkg or /package/pkg
  let pkgMatch = path.match(/^\/(?:(?<org>@[^/]+)\/)?(?<name>[^/@]+)$/)
  if (pkgMatch?.groups) {
    const args = [pkgMatch.groups.org, pkgMatch.groups.name].filter(Boolean).join('/')
    event.res.headers.set('cache-control', cacheControl)
    return sendRedirect(event, `/package/${args}` + (query ? '?' + query : ''), 301)
  }

  // /@org/pkg/v/version or /@org/pkg@version → /package/org/pkg/v/version
  // /pkg/v/version or /pkg@version → /package/pkg/v/version
  const pkgVersionMatch =
    path.match(/^\/(?:(?<org>@[^/]+)\/)?(?<name>[^/@]+)\/v\/(?<version>[^/]+)$/) ||
    path.match(/^\/(?:(?<org>@[^/]+)\/)?(?<name>[^/@]+)@(?<version>[^/]+)$/)

  if (pkgVersionMatch?.groups) {
    const args = [pkgVersionMatch.groups.org, pkgVersionMatch.groups.name].filter(Boolean).join('/')
    event.res.headers.set('cache-control', cacheControl)
    return sendRedirect(
      event,
      `/package/${args}/v/${pkgVersionMatch.groups.version}` + (query ? '?' + query : ''),
      301,
    )
  }

  // /@org → /org/org
  const orgMatch = path.match(/^\/@(?<org>[^/]+)$/)
  if (orgMatch?.groups) {
    event.res.headers.set('cache-control', cacheControl)
    return sendRedirect(event, `/org/${orgMatch.groups.org}` + (query ? '?' + query : ''), 301)
  }
})
