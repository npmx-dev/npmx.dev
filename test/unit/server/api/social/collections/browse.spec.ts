import { describe, expect, it, vi } from 'vite-plus/test'

const { list, state } = vi.hoisted(() => ({
  list: vi.fn(),
  state: { query: {} as Record<string, string> },
}))
vi.mock('nuxt/server', () => ({
  defineHandler: (fn: Function) => fn,
  getQuery: () => state.query,
}))
vi.mock('#server/utils/atproto/utils/request', () => ({
  getPaginationQuery: () => ({ cursor: state.query.cursor, limit: 2 }),
}))
vi.mock('#server/utils/atproto/utils/collections-index', () => ({
  getCollectionsIndexStore: () => ({ list }),
}))
vi.mock('#server/utils/atproto/utils/collections', async importOriginal => ({
  ...(await importOriginal<object>()),
  CollectionsUtils: class {
    // Stands in for moderation: drops every entry by the hidden account
    hydrate = async (entries: { did: string }[], build: Function) =>
      entries
        .filter(entry => entry.did !== 'did:plc:hidden')
        .map(entry => build({ handle: 'alice.test' }, entry))
  },
}))
vi.mock('#server/utils/error-handler', () => ({
  handleApiError: (error: unknown) => {
    throw error
  },
}))

const entry = (did: string, name: string) => ({ did, name })

const handler = (await import('#server/api/social/collections/browse.get')).default

describe('GET /api/social/collections/browse', () => {
  it('reads past index pages that moderation empties', async () => {
    list
      .mockResolvedValueOnce({ entries: [entry('did:plc:hidden', 'Spam')], scanned: 2 })
      .mockResolvedValueOnce({ entries: [entry('did:plc:alice', 'Parsers')], scanned: 2 })
    state.query = { sort: 'recent' }

    const result = await handler({} as never)

    expect(result).toEqual({
      cursor: '4',
      items: [{ ...entry('did:plc:alice', 'Parsers'), handle: 'alice.test' }],
    })
    expect(list.mock.calls).toEqual([
      ['recent', 0, 2],
      ['recent', 2, 2],
    ])
  })
})
