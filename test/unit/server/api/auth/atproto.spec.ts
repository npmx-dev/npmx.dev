import type * as AtprotoLex from '@atproto/lex'
import type { RequestEvent } from 'nuxt/server'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const getCookieMock = vi.hoisted(() => vi.fn())
const getQueryMock = vi.hoisted(() => vi.fn())
const setCookieMock = vi.hoisted(() => vi.fn())
const deleteCookieMock = vi.hoisted(() => vi.fn())
const sendRedirectMock = vi.hoisted(() => vi.fn((_event: unknown, location: string) => location))
const useServerSessionMock = vi.hoisted(() => vi.fn())
const setSessionHintCookieMock = vi.hoisted(() => vi.fn())
const xrpcSafeMock = vi.hoisted(() => vi.fn())

vi.mock('nuxt/server', () => ({
  defineHandler: (fn: Function) => fn,
  useRuntimeConfig: () => ({
    sessionPassword: 'test-session-password-32-chars-long',
  }),
  createError: vi.fn((options: { status?: number; statusCode?: number; message?: string }) =>
    Object.assign(new Error(options.message ?? 'error'), options),
  ),
  getCookie: getCookieMock,
  getQuery: getQueryMock,
  setCookie: setCookieMock,
  deleteCookie: deleteCookieMock,
  sendRedirect: sendRedirectMock,
}))

vi.mock('#oauth/config', () => ({
  clientUri: 'https://npmx.dev',
}))

vi.mock('#server/utils/server-session', () => ({
  useServerSession: useServerSessionMock,
  setSessionHintCookie: setSessionHintCookieMock,
}))

vi.mock('#server/utils/error-handler', () => ({
  handleApiError: vi.fn((error: unknown) => {
    throw error
  }),
}))

vi.mock('#server/utils/atproto/oauth', () => ({
  scope: 'atproto',
}))

vi.mock('@atproto/lex', async importOriginal => {
  const actual = await importOriginal<typeof AtprotoLex>()
  return {
    ...actual,
    Client: class {
      did = 'did:plc:alice123'
      xrpcSafe = xrpcSafeMock
      get = vi.fn(async () => ({ value: {} }))
      createRecord = vi.fn(async () => ({}))
    },
  }
})

vi.mock('@atproto/oauth-client-node', () => ({
  OAuthCallbackError: class extends Error {
    state?: string
  },
}))

const handler = (await import('#server/api/auth/atproto.get')).default

async function initiateLogin(returnTo: string | undefined) {
  getQueryMock.mockReturnValue({ handle: 'alice.bsky.social', returnTo })
  const authorize = vi.fn(
    async (_handle: string, _options: { state: string }) =>
      new URL('https://bsky.social/oauth/authorize'),
  )
  const event = {
    url: new URL('https://npmx.dev/api/auth/atproto?handle=alice.bsky.social'),
    context: { oauthClient: { authorize } },
  } as unknown as RequestEvent

  await handler(event)

  const options = authorize.mock.calls[0]?.[1]
  if (!options) throw new Error('authorize was not called with options')
  const decoded = JSON.parse(options.state) as { data: { redirectPath: string } }
  return decoded.data.redirectPath
}

describe('atproto OAuth handler', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('does not create a server session or set the hint cookie when initiating login', async () => {
    getQueryMock.mockReturnValue({ handle: 'alice.bsky.social', returnTo: '/package/vue' })
    const event = {
      url: new URL('https://npmx.dev/api/auth/atproto?handle=alice.bsky.social'),
      context: {
        oauthClient: {
          authorize: vi.fn(async () => new URL('https://bsky.social/oauth/authorize')),
        },
      },
    } as unknown as RequestEvent

    await expect(handler(event)).resolves.toBe('https://bsky.social/oauth/authorize')
    expect(useServerSessionMock).not.toHaveBeenCalled()
    expect(setSessionHintCookieMock).not.toHaveBeenCalled()
  })

  it('sets the hint cookie after updating the server session on callback', async () => {
    const update = vi.fn()
    useServerSessionMock.mockResolvedValue({ update })
    getQueryMock.mockReturnValue({ code: 'abc', state: 'state' })
    getCookieMock.mockReturnValue('1')
    xrpcSafeMock
      .mockResolvedValueOnce({
        success: true,
        body: {
          did: 'did:plc:alice123',
          handle: 'alice.bsky.social',
          pds: 'https://bsky.social',
        },
      })
      .mockResolvedValueOnce({
        success: true,
        body: { value: { displayName: 'Alice' } },
      })

    const event = {
      url: new URL('https://npmx.dev/api/auth/atproto?code=abc'),
      context: {
        oauthClient: {
          callback: vi.fn(async () => ({
            state: JSON.stringify({ data: { redirectPath: '/package/vue' }, id: 'req123' }),
            session: { did: 'did:plc:alice123', signOut: vi.fn() },
          })),
        },
      },
    } as unknown as RequestEvent

    await expect(handler(event)).resolves.toBe('/package/vue')
    expect(update).toHaveBeenCalledTimes(1)
    expect(setSessionHintCookieMock).toHaveBeenCalledWith(event)
  })

  it('does not set the hint cookie when callback fails', async () => {
    const signOut = vi.fn()
    getQueryMock.mockReturnValue({ code: 'abc', state: 'state' })
    getCookieMock.mockReturnValue(undefined)

    const event = {
      url: new URL('https://npmx.dev/api/auth/atproto?code=abc'),
      context: {
        oauthClient: {
          callback: vi.fn(async () => ({
            state: JSON.stringify({ data: { redirectPath: '/' }, id: 'missing' }),
            session: { did: 'did:plc:alice123', signOut },
          })),
        },
      },
    } as unknown as RequestEvent

    await expect(handler(event)).rejects.toThrow(/Missing authentication state/)
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(useServerSessionMock).not.toHaveBeenCalled()
    expect(setSessionHintCookieMock).not.toHaveBeenCalled()
  })

  describe('returnTo redirect validation', () => {
    it.each([
      ['protocol-relative via dot segment', '/.//evil.com'],
      ['protocol-relative via parent segment', '/a/..//evil.com'],
      ['protocol-relative via backslash after parent segment', '/a/../\\evil.com'],
      ['same-origin absolute URL with double-slash path', 'https://npmx.dev//evil.com'],
      ['plain protocol-relative URL', '//evil.com'],
      ['plain cross-origin URL', 'https://evil.com/phish'],
      ['javascript URL', 'javascript:alert(1)'],
    ])('falls back to / for unsafe returnTo (%s)', async (_label, returnTo) => {
      await expect(initiateLogin(returnTo)).resolves.toBe('/')
    })

    it.each([
      ['relative path', '/package/vue', '/package/vue'],
      [
        'relative path with query and hash',
        '/package/@vue/core?activeTab=deps#peer-dependencies',
        '/package/@vue/core?activeTab=deps#peer-dependencies',
      ],
      ['root with query and hash', '/?a=1&b=2#top', '/?a=1&b=2#top'],
      [
        'same-origin absolute URL',
        'https://npmx.dev/package/vue?tab=deps#install',
        '/package/vue?tab=deps#install',
      ],
      ['missing returnTo', undefined, '/'],
    ])('preserves safe returnTo (%s)', async (_label, returnTo, expected) => {
      await expect(initiateLogin(returnTo)).resolves.toBe(expected)
    })

    it('sanitizes an unsafe redirectPath on callback success', async () => {
      const update = vi.fn()
      useServerSessionMock.mockResolvedValue({ update })
      getQueryMock.mockReturnValue({ code: 'abc', state: 'state' })
      getCookieMock.mockReturnValue('1')
      xrpcSafeMock
        .mockResolvedValueOnce({
          success: true,
          body: {
            did: 'did:plc:alice123',
            handle: 'alice.bsky.social',
            pds: 'https://bsky.social',
          },
        })
        .mockResolvedValueOnce({
          success: true,
          body: { value: { displayName: 'Alice' } },
        })

      const event = {
        url: new URL('https://npmx.dev/api/auth/atproto?code=abc'),
        context: {
          oauthClient: {
            callback: vi.fn(async () => ({
              state: JSON.stringify({ data: { redirectPath: '//evil.com' }, id: 'req123' }),
              session: { did: 'did:plc:alice123', signOut: vi.fn() },
            })),
          },
        },
      } as unknown as RequestEvent

      await expect(handler(event)).resolves.toBe('/')
      expect(sendRedirectMock).toHaveBeenCalledWith(event, '/')
    })

    it('sanitizes an unsafe redirectPath on access_denied callback', async () => {
      const { OAuthCallbackError } = await import('@atproto/oauth-client-node')
      const callbackError = Object.assign(
        new OAuthCallbackError(new URLSearchParams({ error: 'access_denied' })),
        {
          state: JSON.stringify({ data: { redirectPath: '//evil.com' }, id: 'req123' }),
        },
      )
      getQueryMock.mockReturnValue({ error: 'access_denied', state: 'state' })
      getCookieMock.mockReturnValue('1')

      const event = {
        url: new URL('https://npmx.dev/api/auth/atproto?error=access_denied'),
        context: {
          oauthClient: {
            callback: vi.fn(async () => {
              throw callbackError
            }),
          },
        },
      } as unknown as RequestEvent

      await expect(handler(event)).resolves.toBe('/')
      expect(sendRedirectMock).toHaveBeenCalledWith(event, '/')
    })

    it('handles valid and unsafe returnTo values with local dev clientUri', async () => {
      vi.resetModules()
      vi.doMock('#oauth/config', () => ({
        clientUri: 'http://127.0.0.1:3000',
      }))
      const devHandler = (await import('#server/api/auth/atproto.get')).default

      const run = async (returnTo: string) => {
        getQueryMock.mockReturnValue({ handle: 'alice.bsky.social', returnTo })
        const authorize = vi.fn(
          async (_handle: string, _options: { state: string }) =>
            new URL('https://bsky.social/oauth/authorize'),
        )
        const event = {
          url: new URL('http://127.0.0.1:3000/api/auth/atproto?handle=alice.bsky.social'),
          context: { oauthClient: { authorize } },
        } as unknown as RequestEvent

        await devHandler(event)

        const options = authorize.mock.calls[0]?.[1]
        if (!options) throw new Error('authorize was not called with options')
        const decoded = JSON.parse(options.state) as { data: { redirectPath: string } }
        return decoded.data.redirectPath
      }

      try {
        await expect(run('/package/vue?tab=deps#install')).resolves.toBe(
          '/package/vue?tab=deps#install',
        )
        await expect(run('http://127.0.0.1:3000/package/vue?tab=deps#install')).resolves.toBe(
          '/package/vue?tab=deps#install',
        )
        await expect(run('http://127.0.0.1:3000//evil.com')).resolves.toBe('/')
      } finally {
        vi.doMock('#oauth/config', () => ({
          clientUri: 'https://npmx.dev',
        }))
        vi.resetModules()
      }
    })
  })
})
