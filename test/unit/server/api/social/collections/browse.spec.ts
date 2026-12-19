import { afterAll, describe, expect, it, vi } from 'vite-plus/test'

let query: Record<string, string> = {}
const list = vi.fn()
vi.stubGlobal('defineEventHandler', (fn: Function) => fn)
vi.stubGlobal('getQuery', () => query)
vi.stubGlobal('getPaginationQuery', () => ({ cursor: query.cursor, limit: 2 }))
vi.stubGlobal('getCollectionsIndexStore', () => ({ list }))
vi.stubGlobal(
  'CollectionsUtils',
  class {
    // Stands in for moderation: drops every entry by the hidden account
    hydrate = async (entries: { did: string }[], build: Function) =>
      entries
        .filter(entry => entry.did !== 'did:plc:hidden')
        .map(entry => build({ handle: 'alice.test' }, entry))
  },
)
vi.stubGlobal('handleApiError', (error: unknown) => {
  throw error
})

const entry = (did: string, name: string) => ({ did, name })

const handler = (await import('#server/api/social/collections/browse.get')).default

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('GET /api/social/collections/browse', () => {
  it('reads past index pages that moderation empties', async () => {
    list
      .mockResolvedValueOnce({ entries: [entry('did:plc:hidden', 'Spam')], scanned: 2 })
      .mockResolvedValueOnce({ entries: [entry('did:plc:alice', 'Parsers')], scanned: 2 })
    query = { sort: 'recent' }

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
