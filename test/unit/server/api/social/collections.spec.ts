import type { RequestEvent } from 'nuxt/server'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const readBody = vi.hoisted(() => vi.fn())
vi.mock('nuxt/server', () => ({
  createError: (options: object) => Object.assign(new Error('error'), options),
  getQuery: vi.fn(),
  getRouterParam: (_event: unknown, name: string) =>
    name === 'rkey' ? '3m5k5baifas2a' : 'did:plc:owner',
  readBody,
}))
vi.mock('#server/utils/atproto/oauth', () => ({
  eventHandlerWithOAuthSession:
    (handler: (event: RequestEvent, session: unknown) => unknown) => (event: RequestEvent) =>
      handler(event, 'session'),
}))
const writes = vi.hoisted(() => ({ createCollection: vi.fn(), updateCollection: vi.fn() }))
vi.mock('#server/utils/atproto/utils/collection-writes', () => writes)

const { default: post } = await import('#server/api/social/collections/index.post')
const { default: put } = await import('#server/api/social/collections/[identifier]/[rkey].put')
const event = {} as RequestEvent

beforeEach(() => {
  vi.clearAllMocks()
})

describe('writing a collection', () => {
  it('answers 400 to an invalid body', async () => {
    readBody.mockResolvedValue({ name: ' ', items: [], cid: 'cid' })
    await expect(post(event)).rejects.toMatchObject({ status: 400 })
    await expect(put(event)).rejects.toMatchObject({ status: 400 })
    expect(writes.createCollection).not.toHaveBeenCalled()
    expect(writes.updateCollection).not.toHaveBeenCalled()
  })

  it('passes on a valid one', async () => {
    readBody.mockResolvedValue({ name: 'Parsers', items: [], cid: 'cid' })
    await post(event)
    await put(event)
    expect(writes.createCollection).toHaveBeenCalledWith('session', { name: 'Parsers', items: [] })
    expect(writes.updateCollection).toHaveBeenCalledWith(
      'session',
      { identifier: 'did:plc:owner', rkey: '3m5k5baifas2a' },
      { name: 'Parsers', items: [], cid: 'cid' },
    )
  })
})
