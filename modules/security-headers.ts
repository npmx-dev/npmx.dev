import process from 'node:process'
import { defineNuxtModule, useNuxt } from 'nuxt/kit'
import { FRAME_ANCESTORS_CSP } from '../shared/utils/constants.ts'

/**
 * Adds security headers to all responses. The policy of HTML pages is set with `csp` in
 * `nuxt.config.ts`.
 *
 * A `Content-Security-Policy` header in a route rule replaces the policy of pages that are
 * rendered on request, so only prerendered pages get one here: their policy is in a <meta> tag,
 * which does not support `frame-ancestors`. `server/plugins/frame-ancestors.ts` covers responses
 * that are not pages.
 */
export default defineNuxtModule({
  meta: { name: 'security-headers' },
  setup() {
    const nuxt = useNuxt()
    const devtools = nuxt.options.devtools

    const isDevtoolsRuntime = nuxt.options.dev && devtools.enabled !== false && !process.env.TEST

    const securityHeaders = {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    }

    nuxt.options.routeRules ??= {}
    const wildCardRules = nuxt.options.routeRules['/**']
    nuxt.options.routeRules['/**'] = {
      ...wildCardRules,
      headers: {
        ...wildCardRules?.headers,
        ...securityHeaders,
      },
    }

    nuxt.hook('nitro:init', nitro => {
      nitro.hooks.hook('prerender:done', ({ prerenderedRoutes }) => {
        for (const { route, contentType } of prerenderedRoutes) {
          if (!contentType?.includes('html')) continue
          const rule = nitro.options.routeRules[route]
          nitro.options.routeRules[route] = {
            ...rule,
            headers: { ...rule?.headers, 'Content-Security-Policy': FRAME_ANCESTORS_CSP },
          }
        }
        nitro.routing.sync()
      })
    })

    if (!isDevtoolsRuntime) return

    if (nuxt.options.csp) {
      const {
        'connect-src': connectSrc,
        'frame-src': frameSrc,
        'script-src': scriptSrc,
        'style-src': styleSrc,
      } = nuxt.options.csp.directives
      if (Array.isArray(connectSrc)) connectSrc.push('https://api.iconify.design')
      if (Array.isArray(frameSrc)) frameSrc.push("'self'")
      // The inline script DevTools uses to measure page load, which has no nonce.
      if (Array.isArray(scriptSrc)) {
        scriptSrc.push("'sha256-ywX1jMWBvLA4vnpd6j5yBtD3YAo2d1bvP29VM4VZ4so='")
      }
      // DevTools adds <style> elements that have no nonce.
      if (Array.isArray(styleSrc)) styleSrc.push("'unsafe-inline'")
    }

    const devtoolsRule = nuxt.options.routeRules['/__nuxt_devtools__/**']
    nuxt.options.routeRules['/__nuxt_devtools__/**'] = {
      ...devtoolsRule,
      headers: {
        ...wildCardRules?.headers,
        ...securityHeaders,
        ...devtoolsRule?.headers,
        'X-Frame-Options': 'SAMEORIGIN',
        'Content-Security-Policy': `frame-ancestors 'self'`,
      },
    }
  },
})
