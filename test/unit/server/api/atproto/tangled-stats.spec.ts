import type { H3Event } from 'nitro/h3'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const createForgeProviderMock = vi.hoisted(() => vi.fn())
const getRouterParamMock = vi.hoisted(() => vi.fn())

vi.mock('nitro/cache', () => ({
  defineCachedHandler: (fn: Function) => fn,
}))

vi.mock('nitro/h3', () => ({
  getRouterParam: getRouterParamMock,
}))

vi.mock('nuxt/server', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createError: vi.fn((options: unknown) => options),
}))

vi.mock('#shared/utils/forges', () => ({
  createForgeProvider: createForgeProviderMock,
  toForgeRepoRef: (ref: unknown) => ref,
}))

const handler = (await import('#server/api/atproto/tangled-stats/[owner]/[...repo].get')).default
const fakeEvent = {} as H3Event

describe('tangled stats API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getRouterParamMock.mockImplementation((_event: unknown, name: string) =>
      name === 'owner' ? 'evil.test' : 'repo',
    )
  })

  it('blocks requests to private hosts made by the forge', async () => {
    createForgeProviderMock.mockImplementation(
      async (_ref: unknown, options: { fetch: typeof fetch }) => ({
        repos: {
          get: () =>
            options.fetch('https://127.0.0.1/xrpc/org.tangled.repo.get', { redirect: 'manual' }),
        },
      }),
    )

    await expect(handler(fakeEvent)).rejects.toMatchObject({
      cause: { message: expect.stringMatching(/non-unicast/) },
    })
  })

  it('returns the counts the forge reported, without inventing zeros', async () => {
    createForgeProviderMock.mockResolvedValue({
      repos: { get: async () => ({ stars: 3 }) },
    })

    await expect(handler(fakeEvent)).resolves.toEqual({ stars: 3, forks: undefined })
  })
})
