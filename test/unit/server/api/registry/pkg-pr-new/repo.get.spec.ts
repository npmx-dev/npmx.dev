import type { H3Event } from 'nitro/h3'
import { describe, expect, it, vi, beforeEach } from 'vite-plus/test'

const { fetchRawMock } = vi.hoisted(() => ({ fetchRawMock: vi.fn() }))

let routerParams: Record<string, string> = {}

vi.mock('nitro/cache', () => ({
  defineCachedHandler: (fn: Function) => fn,
}))
vi.mock('nitro/h3', () => ({
  getRouterParam: (_event: H3Event, name: string) => routerParams[name],
}))
vi.mock('ofetch', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  $fetch: Object.assign(vi.fn(), { raw: fetchRawMock }),
}))

const handler = (await import('#server/api/registry/pkg-pr-new/[owner]/[repo].get'))
  .default as unknown as (event: H3Event) => Promise<{ hasReleases: boolean; url: string }>

const fakeEvent = {} as H3Event

describe('pkg-pr-new availability API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    routerParams = {}
  })

  it('throws 400 when owner/repo are missing', async () => {
    routerParams = { owner: 'vitejs' }
    await expect(handler(fakeEvent)).rejects.toMatchObject({ status: 400 })
  })

  it.each([
    { owner: '..', repo: 'vite' },
    { owner: 'vitejs', repo: '.' },
    { owner: 'vitejs/vite', repo: 'vite' },
    { owner: 'vitejs', repo: 'vite/../x' },
  ])('throws 400 for invalid owner/repo $owner/$repo', async params => {
    routerParams = params
    await expect(handler(fakeEvent)).rejects.toMatchObject({ status: 400 })
    expect(fetchRawMock).not.toHaveBeenCalled()
  })

  it('returns hasReleases true when x-has-releases is 1', async () => {
    routerParams = { owner: 'vitejs', repo: 'vite' }
    fetchRawMock.mockResolvedValue({
      headers: {
        get: (name: string) => (name === 'x-has-releases' ? '1' : null),
      },
    })

    const result = await handler(fakeEvent)

    expect(fetchRawMock).toHaveBeenCalledWith('https://pkg.pr.new/~/vitejs/vite', {
      method: 'HEAD',
      timeout: 3000,
      retry: 0,
    })
    expect(result).toEqual({
      hasReleases: true,
      url: 'https://pkg.pr.new/~/vitejs/vite',
    })
  })

  it('returns hasReleases false when x-has-releases is 0', async () => {
    routerParams = { owner: 'owner', repo: 'repo' }
    fetchRawMock.mockResolvedValue({
      headers: {
        get: (name: string) => (name === 'x-has-releases' ? '0' : null),
      },
    })

    const result = await handler(fakeEvent)

    expect(result).toEqual({
      hasReleases: false,
      url: 'https://pkg.pr.new/~/owner/repo',
    })
  })

  it('returns hasReleases false when the HEAD request fails', async () => {
    routerParams = { owner: 'owner', repo: 'repo' }
    fetchRawMock.mockRejectedValue(new Error('network error'))

    const result = await handler(fakeEvent)

    expect(result).toEqual({
      hasReleases: false,
      url: 'https://pkg.pr.new/~/owner/repo',
    })
  })
})
