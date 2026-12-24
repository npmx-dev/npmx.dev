import process from 'node:process'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const { useNuxt } = vi.hoisted(() => ({
  useNuxt: vi.fn(),
}))

vi.mock('nuxt/kit', () => ({
  defineNuxtModule: <T>(module: T) => module,
  useNuxt,
}))

import securityHeadersModule from '../../../modules/security-headers'

type RouteRule = {
  headers?: Record<string, string>
  redirect?: string
}

type PrerenderDone = (result: {
  prerenderedRoutes: Array<{ route: string; contentType?: string }>
}) => void

function createNuxt(options: { devtools?: boolean | { enabled?: boolean }; dev?: boolean } = {}) {
  const nitro = {
    options: { routeRules: {} as Record<string, RouteRule> },
    hooks: { hook: vi.fn<(name: string, callback: PrerenderDone) => void>() },
    routing: { sync: vi.fn() },
  }
  return {
    nitro,
    hook: (_name: string, callback: (value: typeof nitro) => void) => callback(nitro),
    options: {
      dev: false,
      devtools: false,
      routeRules: {} as Record<string, RouteRule>,
      csp: {
        directives: {
          'connect-src': ["'self'"],
          'frame-src': ['https://bsky.app'],
          'style-src': ["'self'"],
          'script-src': ["'self'"],
        },
      },
      ...options,
    },
  }
}

describe('security headers module', () => {
  beforeEach(() => {
    delete process.env.TEST
    useNuxt.mockReset()
  })

  it('keeps security headers and only relaxes devtools-specific bits in dev', () => {
    const nuxt = createNuxt({ dev: true, devtools: { enabled: true } })
    nuxt.options.routeRules = {
      '/**': { headers: { 'Permissions-Policy': 'camera=()' } },
      '/__nuxt_devtools__/**': {
        headers: { 'Cache-Control': 'no-store' },
        redirect: '/devtools',
      },
    }

    useNuxt.mockReturnValue(nuxt)
    securityHeadersModule.setup()

    expect(nuxt.options.csp.directives).toEqual({
      'connect-src': ["'self'", 'https://api.iconify.design'],
      'frame-src': ['https://bsky.app', "'self'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'script-src': ["'self'", expect.stringMatching(/^'sha256-.+'$/)],
    })
    expect(nuxt.options.routeRules['/**']?.headers).toEqual({
      'Permissions-Policy': 'camera=()',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    })
    expect(nuxt.options.routeRules['/__nuxt_devtools__/**']).toEqual({
      headers: {
        'Cache-Control': 'no-store',
        'Permissions-Policy': 'camera=()',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Content-Security-Policy': "frame-ancestors 'self'",
      },
      redirect: '/devtools',
    })
  })

  it('does not apply devtools relaxations when devtools are disabled via object config', () => {
    const nuxt = createNuxt({ dev: true, devtools: { enabled: false } })

    useNuxt.mockReturnValue(nuxt)
    securityHeadersModule.setup()

    expect(nuxt.options.csp.directives['connect-src']).toEqual(["'self'"])
    expect(nuxt.options.csp.directives['frame-src']).toEqual(['https://bsky.app'])
    expect(nuxt.options.csp.directives['script-src']).toEqual(["'self'"])
    expect(nuxt.options.csp.directives['style-src']).toEqual(["'self'"])
    expect(nuxt.options.routeRules['/__nuxt_devtools__/**']).toBeUndefined()
  })

  it('sends frame-ancestors as a header for prerendered pages only', () => {
    const nuxt = createNuxt()
    nuxt.nitro.options.routeRules['/about'] = { headers: { 'X-Robots-Tag': 'noindex' } }

    useNuxt.mockReturnValue(nuxt)
    securityHeadersModule.setup()

    const [name, onPrerenderDone] = nuxt.nitro.hooks.hook.mock.calls[0]!
    expect(name).toBe('prerender:done')
    onPrerenderDone({
      prerenderedRoutes: [
        { route: '/about', contentType: 'text/html;charset=utf-8' },
        { route: '/about/_payload.json', contentType: 'application/json' },
      ],
    })

    expect(nuxt.nitro.options.routeRules).toEqual({
      '/about': {
        headers: {
          'X-Robots-Tag': 'noindex',
          'Content-Security-Policy': "frame-ancestors 'none'",
        },
      },
    })
    expect(nuxt.nitro.routing.sync).toHaveBeenCalled()
  })
})
