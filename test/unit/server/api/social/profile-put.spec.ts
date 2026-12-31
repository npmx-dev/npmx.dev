import type * as AtprotoLex from '@atproto/lex'
import type { RequestEvent } from 'nuxt/server'
import type * as Dev from '#shared/types/lexicons/dev'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const readBodyMock = vi.hoisted(() => vi.fn())
const clientPutMock = vi.hoisted(() => vi.fn())
const updateProfileCacheMock = vi.hoisted(() => vi.fn())
const throwOnMissingOAuthScopeMock = vi.hoisted(() => vi.fn())

vi.mock('nuxt/server', () => ({
  createError: (options: { status?: number; statusCode?: number; statusText?: string }) => options,
  readBody: readBodyMock,
}))

vi.mock('@atproto/lex', async importOriginal => ({
  ...(await importOriginal<typeof AtprotoLex>()),
  Client: class {
    put = clientPutMock
  },
}))

vi.mock('#server/utils/atproto/oauth', () => ({
  eventHandlerWithOAuthSession:
    (fn: (event: RequestEvent, session: { did: { toString(): string } }) => unknown) =>
    (event: RequestEvent) =>
      fn(event, { did: { toString: () => 'did:plc:testuser' } }),
  throwOnMissingOAuthScope: throwOnMissingOAuthScopeMock,
}))

vi.mock('#server/utils/atproto/utils/profile', () => ({
  ProfileUtils: class {
    updateProfileCache = updateProfileCacheMock
  },
}))

// Shared modules the handler imports read other lexicons, so keep the real ones
vi.mock('#shared/types/lexicons/dev', async importOriginal => {
  const actual = await importOriginal<typeof Dev>()
  return {
    ...actual,
    npmx: {
      ...actual.npmx,
      actor: {
        ...actual.npmx.actor,
        profile: {
          ...actual.npmx.actor.profile,
          $build: (input: Record<string, unknown>) => input,
        },
      },
    },
  }
})

vi.stubGlobal('PROFILE_SCOPE', 'repo:dev.npmx.actor.profile')

const handler = (await import('#server/api/social/profile/[identifier]/index.put')).default
const fakeEvent = {} as RequestEvent

describe('PUT /api/social/profile/[identifier]', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    throwOnMissingOAuthScopeMock.mockResolvedValue(undefined)
    clientPutMock.mockResolvedValue({ validationStatus: 'valid' })
    updateProfileCacheMock.mockResolvedValue(undefined)
  })

  it.each([
    ['numeric website', { displayName: 'Alice', website: 123 }],
    ['invalid website URL', { displayName: 'Alice', website: 'not-a-url' }],
    ['non-HTTP(S) website URL', { displayName: 'Alice', website: 'javascript:alert(1)' }],
  ])('returns 400 for %s without updating profile', async (_label, payload) => {
    readBodyMock.mockResolvedValue(payload)

    await expect(handler(fakeEvent)).rejects.toMatchObject({ status: 400 })
    expect(clientPutMock).not.toHaveBeenCalled()
    expect(updateProfileCacheMock).not.toHaveBeenCalled()
  })

  it.each([
    ['omitted website', { displayName: 'Alice' }],
    ['empty website', { displayName: 'Alice', website: '' }],
    ['valid https website', { displayName: 'Alice', website: 'https://example.com' }],
  ])('accepts %s and updates profile', async (_label, payload) => {
    readBodyMock.mockResolvedValue(payload)

    await expect(handler(fakeEvent)).resolves.toBe('valid')
    expect(clientPutMock).toHaveBeenCalledOnce()
    expect(updateProfileCacheMock).toHaveBeenCalledWith('did:plc:testuser', payload)
  })
})
