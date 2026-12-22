import {
  createApp,
  defineEventHandler,
  eventHandler,
  sendRedirect,
  setHeader,
  toWebHandler,
} from 'h3'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const fetchLatestVersion = vi.fn<(name: string) => Promise<string | null>>()

vi.stubGlobal('defineEventHandler', defineEventHandler)
vi.stubGlobal('sendRedirect', sendRedirect)
vi.stubGlobal('setHeader', setHeader)
vi.stubGlobal('getRouteRules', () => ({}))
vi.stubGlobal('fetchLatestVersion', fetchLatestVersion)

const { default: middleware } =
  await import('../../../../server/middleware/canonical-redirects.global')

const app = createApp()
app.use(middleware)
app.use(eventHandler(() => 'page'))
const handler = toWebHandler(app)

async function request(path: string) {
  const response = await handler(new Request(`http://localhost${path}`))
  return {
    status: response.status,
    location: response.headers.get('location'),
    cacheControl: response.headers.get('cache-control'),
  }
}

describe('activeTab redirects', () => {
  beforeEach(() => {
    fetchLatestVersion.mockResolvedValue('1.2.3')
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it.each([
    ['/package/vue?activeTab=versions', 301, '/package/vue/versions'],
    ['/package/vue?activeTab=code', 302, '/package-code/vue/v/1.2.3'],
    ['/package/vue?activeTab=readme', 302, '/package/vue'],
    ['/package/@nuxt/kit?activeTab=', 302, '/package/@nuxt/kit'],
    ['/package/vue/v/3.5.0?activeTab=versions', 302, '/package/vue/v/3.5.0'],
    ['/vue?activeTab=versions', 301, '/package/vue?activeTab=versions'],
  ])('%s → %i %s', async (path, status, location) => {
    expect(await request(path)).toEqual({
      status,
      location,
      cacheControl: expect.stringContaining('s-maxage'),
    })
  })

  it('does not cache the redirect when the latest version is unavailable', async () => {
    fetchLatestVersion.mockResolvedValue(null)

    expect(await request('/package/vue?activeTab=code')).toEqual({
      status: 302,
      location: '/package/vue',
      cacheControl: null,
    })
  })

  it('keeps other query params, including values that contain a question mark', async () => {
    const { location } = await request('/package/vue?activeTab=readme&foo=a?b&keep=c')

    const { pathname, searchParams } = new URL(location!, 'http://localhost')
    expect(pathname).toBe('/package/vue')
    expect(Object.fromEntries(searchParams)).toEqual({ foo: 'a?b', keep: 'c' })
  })

  it('leaves package pages without activeTab alone', async () => {
    expect(await request('/package/vue')).toMatchObject({ status: 200, location: null })
  })
})
