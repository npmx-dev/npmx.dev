import type { CacheAdapter } from '#server/utils/cache/shared'
import type { MiniDoc } from '#shared/types/social'
import type { Backlink } from '#shared/utils/constellation'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { collectionSubjectRef, packageSubjectRef } from '#shared/utils/constants'

const { CollectionsUtils } = await import('#server/utils/atproto/utils/collections')
const { AccountModerationUtils, BLUESKY_MODERATION_DID, isHiddenByLabels } =
  await import('#server/utils/atproto/utils/moderation')

type Deps = NonNullable<ConstructorParameters<typeof CollectionsUtils>[0]>

const ALICE = 'did:plc:alice'
const BOB = 'did:plc:bob'
const MALLORY = 'did:plc:mallory'
const RKEY_A = '3m5k5baifas2a'
const RKEY_B = '3m5k5baifas2b'
const RKEY_C = '3m5k5baifas2c'

// Mirrors RedisCacheAdapter, which returns undefined for falsy values
function memoryCache(): CacheAdapter {
  const store = new Map<string, unknown>()
  return {
    get: async <T>(key: string) => (store.get(key) || undefined) as T | undefined,
    set: async (key, value) => void store.set(key, value),
    delete: async key => void store.delete(key),
  }
}

const miniDoc = (did: string): MiniDoc => ({
  did,
  handle: `${did.split(':').pop()}.test`,
  pds: `https://pds.${did.split(':').pop()}.test`,
  signing_key: 'key',
})

const record = (name: string, subjectRefs: string[]) => ({
  $type: 'dev.npmx.collection',
  name,
  items: subjectRefs.map(subjectRef => ({ subjectRef })),
  createdAt: '2026-11-01T00:00:00.000Z',
})

type RecordMap = Record<string, unknown>
const key = (did: string, rkey: string) => `${did}/${rkey}`

function setup(records: RecordMap, overrides: Partial<Deps> = {}) {
  const constellation = {
    getBackLinks: vi.fn(async (..._args: unknown[]) => ({
      data: { total: 0, records: [] as Backlink[], cursor: undefined as string | undefined },
      isStale: false,
      cachedAt: null,
    })),
    getLinksDistinctDids: vi.fn(async (..._args: unknown[]) => ({
      data: { total: 0, linking_dids: [] as string[], cursor: undefined as string | undefined },
      isStale: false,
      cachedAt: null,
    })),
  }
  const fetchRecord = vi.fn(async (doc: MiniDoc, rkey: string) => {
    const value = records[key(doc.did, rkey)]
    return value ? { uri: collectionSubjectRef(doc.did, rkey), cid: `cid-${rkey}`, value } : null
  })
  const deps: Deps = {
    constellation: constellation as unknown as Deps['constellation'],
    cache: memoryCache(),
    resolveIdentity: async identifier => miniDoc(identifier),
    fetchRecord,
    listRecords: async () => ({ records: [] }),
    listFollows: async () => ({ records: [] }),
    moderation: { getHiddenDids: async () => new Set(), isHidden: async () => false },
    ...overrides,
  }
  return { utils: new CollectionsUtils(deps), constellation, fetchRecord }
}

describe('CollectionsUtils.getCollection', () => {
  it('parses package items and keeps ones it does not understand', async () => {
    const { utils } = setup({
      [key(ALICE, RKEY_A)]: record('Parsers', [
        packageSubjectRef('commander'),
        'https://example.com/whatever',
      ]),
    })

    const view = await utils.getCollection(ALICE, RKEY_A)

    expect(view?.name).toBe('Parsers')
    expect(view?.itemCount).toBe(2)
    expect(view?.items).toEqual([
      expect.objectContaining({ kind: 'package', packageName: 'commander' }),
      expect.objectContaining({ kind: 'unknown', subjectRef: 'https://example.com/whatever' }),
    ])
  })

  it('returns null for missing and invalid records', async () => {
    const { utils } = setup({
      [key(ALICE, RKEY_B)]: { name: 'no items or createdAt' },
      [key(ALICE, RKEY_C)]: record('', []),
    })
    expect(await utils.getCollection(ALICE, RKEY_A)).toBeNull()
    expect(await utils.getCollection(ALICE, RKEY_B)).toBeNull()
    expect(await utils.getCollection(ALICE, RKEY_C)).toBeNull()
  })

  it('returns null when the author is hidden', async () => {
    const { utils } = setup(
      { [key(MALLORY, RKEY_A)]: record('x', []) },
      {
        moderation: {
          getHiddenDids: async () => new Set([MALLORY]),
          isHidden: async did => did === MALLORY,
        },
      },
    )
    expect(await utils.getCollection(MALLORY, RKEY_A)).toBeNull()
  })

  it("names records by the owner's DID, not the URI their PDS reports", async () => {
    const { utils } = setup(
      {},
      {
        fetchRecord: async () => ({
          uri: collectionSubjectRef(BOB, RKEY_A),
          cid: 'cid',
          value: record('x', []),
        }),
      },
    )
    const view = await utils.getCollection(MALLORY, RKEY_A)
    expect(view?.uri).toBe(collectionSubjectRef(MALLORY, RKEY_A))
  })

  it('builds the URI itself when caching a write', async () => {
    const { utils, fetchRecord } = setup({})
    await utils.setStoredRecord(MALLORY, RKEY_A, { cid: 'cid', value: record('x', []) as never })
    const view = await utils.getCollection(MALLORY, RKEY_A)
    expect(fetchRecord).not.toHaveBeenCalled()
    expect(view?.uri).toBe(collectionSubjectRef(MALLORY, RKEY_A))
  })

  it('shows included collections as summaries without expanding them', async () => {
    const { utils, fetchRecord } = setup({
      [key(ALICE, RKEY_A)]: record('A', [collectionSubjectRef(BOB, RKEY_B)]),
      [key(BOB, RKEY_B)]: record('B', [collectionSubjectRef(ALICE, RKEY_A)]),
    })

    const view = await utils.getCollection(ALICE, RKEY_A)

    expect(view?.items).toEqual([
      expect.objectContaining({
        kind: 'collection',
        collection: expect.objectContaining({ name: 'B', handle: 'bob.test', itemCount: 1 }),
      }),
    ])
    expect(view?.items[0]).not.toHaveProperty('collection.items')
    // B's own include of A isn't followed, so cycles can't happen
    expect(fetchRecord).toHaveBeenCalledTimes(2)
  })

  it('marks hidden and unresolvable nested collections', async () => {
    const { utils } = setup(
      {
        [key(ALICE, RKEY_A)]: record('A', [
          collectionSubjectRef(MALLORY, RKEY_B),
          collectionSubjectRef(BOB, RKEY_C),
        ]),
        [key(MALLORY, RKEY_B)]: record('spam', []),
      },
      {
        moderation: {
          getHiddenDids: async dids => new Set(dids.filter(did => did === MALLORY)),
          isHidden: async did => did === MALLORY,
        },
      },
    )

    const view = await utils.getCollection(ALICE, RKEY_A)

    expect(view?.items).toEqual([
      expect.objectContaining({ collection: null, unavailableReason: 'hidden' }),
      expect.objectContaining({ collection: null, unavailableReason: 'unresolvable' }),
    ])
  })

  it('gives up on included collections that outlast the time budget', async () => {
    vi.useFakeTimers()
    try {
      const records: RecordMap = {
        [key(ALICE, RKEY_A)]: record('A', [
          collectionSubjectRef(BOB, RKEY_B),
          collectionSubjectRef(MALLORY, RKEY_C),
        ]),
        [key(BOB, RKEY_B)]: record('B', []),
      }
      const { utils } = setup(records, {
        fetchRecord: async (doc, rkey) => {
          if (doc.did === MALLORY) return new Promise(() => {})
          const value = records[key(doc.did, rkey)]
          return { uri: collectionSubjectRef(doc.did, rkey), cid: `cid-${rkey}`, value }
        },
      })

      const pending = utils.getCollection(ALICE, RKEY_A)
      await vi.advanceTimersByTimeAsync(10_000)
      const view = await pending

      expect(view?.items).toEqual([
        expect.objectContaining({ collection: expect.objectContaining({ name: 'B' }) }),
        expect.objectContaining({ collection: null, unavailableReason: 'unresolvable' }),
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps a write cached while an older read was still in flight', async () => {
    let finishFetch!: (value: Awaited<ReturnType<Deps['fetchRecord']>>) => void
    const { utils } = setup(
      {},
      { fetchRecord: () => new Promise(resolve => (finishFetch = resolve)) },
    )
    const reading = utils.getCollection(ALICE, RKEY_A)
    await vi.waitFor(() => expect(finishFetch).toBeDefined())
    await utils.setStoredRecord(ALICE, RKEY_A, { cid: 'new', value: record('New', []) as never })
    finishFetch({ uri: '', cid: 'old', value: record('Old', []) })

    expect((await reading)?.name).toBe('New')
    expect((await utils.getCollection(ALICE, RKEY_A))?.name).toBe('New')
  })

  it('aggregates like, follow and included-in stats', async () => {
    const { utils, constellation } = setup({ [key(ALICE, RKEY_A)]: record('A', []) })
    constellation.getLinksDistinctDids.mockImplementation(async (...args: unknown[]) => ({
      data: {
        total: args[1] === 'dev.npmx.feed.like' ? 7 : 2,
        linking_dids: [],
        cursor: undefined,
      },
      isStale: false,
      cachedAt: null,
    }))
    constellation.getBackLinks.mockImplementation(async (...args: unknown[]) => ({
      data: {
        total: args[1] === 'dev.npmx.feed.like' ? 1 : 3,
        records:
          args[1] === 'dev.npmx.feed.like'
            ? [{ did: BOB, collection: 'dev.npmx.feed.like', rkey: '3likerkey' }]
            : [],
        cursor: undefined,
      },
      isStale: false,
      cachedAt: null,
    }))

    const view = await utils.getCollection(ALICE, RKEY_A, BOB)

    expect(view).toMatchObject({
      likes: { total: 7, viewerHas: true },
      follows: { total: 2, viewerHas: false },
      includedInCount: 3,
    })
    expect(constellation.getLinksDistinctDids).toHaveBeenCalledWith(
      collectionSubjectRef(ALICE, RKEY_A),
      'dev.npmx.feed.like',
      '.subjectRef',
      1,
      undefined,
      0,
    )
  })

  it('caches records, including misses', async () => {
    const { utils, fetchRecord } = setup({ [key(ALICE, RKEY_A)]: record('A', []) })
    await utils.getCollection(ALICE, RKEY_A)
    await utils.getCollection(ALICE, RKEY_A)
    await utils.getCollection(ALICE, RKEY_B)
    await utils.getCollection(ALICE, RKEY_B)
    expect(fetchRecord).toHaveBeenCalledTimes(2)
  })
})

describe('CollectionsUtils reactions', () => {
  const uri = collectionSubjectRef(ALICE, RKEY_A)

  it.each([
    ['like', 'dev.npmx.feed.like', '.subjectRef'],
    ['follow', 'dev.npmx.graph.follow', '.subject'],
  ] as const)(
    'counts a %s immediately, before Constellation sees it',
    async (reaction, nsid, path) => {
      const { utils, constellation } = setup({})
      constellation.getLinksDistinctDids.mockResolvedValue({
        data: { total: 2, linking_dids: [], cursor: undefined },
        isStale: false,
        cachedAt: null,
      })

      const before = await utils.getReactionTotal(reaction, uri)
      expect(await utils.recordReaction(reaction, uri, BOB, '3recordkey', before)).toEqual({
        total: 3,
        viewerHas: true,
      })
      expect(await utils.getReaction(reaction, uri, BOB)).toEqual({ total: 3, viewerHas: true })
      expect(await utils.getViewerReaction(reaction, uri, BOB)).toEqual({
        did: BOB,
        collection: nsid,
        rkey: '3recordkey',
      })
      expect(constellation.getLinksDistinctDids).toHaveBeenCalledWith(
        uri,
        nsid,
        path,
        1,
        undefined,
        0,
      )

      expect(await utils.recordUnreaction(reaction, uri, BOB, 3)).toEqual({
        total: 2,
        viewerHas: false,
      })
      expect(await utils.getViewerReaction(reaction, uri, BOB)).toBeNull()
      expect(constellation.getLinksDistinctDids).toHaveBeenCalledTimes(1)
    },
  )

  it('keeps likes and follows apart', async () => {
    const { utils } = setup({})
    await utils.recordReaction('like', uri, BOB, '3likerkey', 0)
    expect(await utils.getReaction('follow', uri, BOB)).toEqual({ total: 0, viewerHas: false })
  })

  it('never goes below zero', async () => {
    const { utils } = setup({})
    expect(await utils.recordUnreaction('like', uri, BOB, 0)).toEqual({
      total: 0,
      viewerHas: false,
    })
  })
})

describe('CollectionsUtils.listFollowedCollections', () => {
  it('hydrates followed collections and drops unknown, missing and duplicate subjects', async () => {
    const { utils } = setup(
      { [key(ALICE, RKEY_A)]: record('Parsers', []) },
      {
        listFollows: async () => ({
          cursor: 'next',
          records: [
            { rkey: 'f1', subject: collectionSubjectRef(ALICE, RKEY_A) },
            { rkey: 'f2', subject: collectionSubjectRef(ALICE, RKEY_A) },
            { rkey: 'f3', subject: collectionSubjectRef(ALICE, RKEY_B) },
            { rkey: 'f4', subject: 'at://did:plc:alice/app.bsky.feed.post/3abc' },
          ],
        }),
      },
    )
    const page = await utils.listFollowedCollections(BOB, 10)
    expect(page.cursor).toBe('next')
    expect(page.items.map(c => c.name)).toEqual(['Parsers'])
  })

  it('reads past pages that filtering empties, up to a cap', async () => {
    const pages: Record<string, { cursor?: string; subject: string }> = {
      start: { cursor: 'p2', subject: collectionSubjectRef(ALICE, RKEY_B) },
      p2: { cursor: 'p3', subject: collectionSubjectRef(ALICE, RKEY_B) },
      p3: { cursor: 'p4', subject: collectionSubjectRef(ALICE, RKEY_A) },
    }
    const listFollows = vi.fn(async (_doc: MiniDoc, _limit: number, cursor?: string) => {
      const { cursor: next, subject } = pages[cursor ?? 'start']!
      return { cursor: next, records: [{ rkey: 'f', subject }] }
    })
    const { utils } = setup({ [key(ALICE, RKEY_A)]: record('Parsers', []) }, { listFollows })

    const page = await utils.listFollowedCollections(BOB, 1)
    expect(page).toMatchObject({ cursor: 'p4', items: [{ name: 'Parsers' }] })

    pages.p3 = { cursor: 'p4', subject: collectionSubjectRef(ALICE, RKEY_C) }
    listFollows.mockClear()
    // Gives up after three pages rather than walking an account's whole follow list
    expect(await utils.listFollowedCollections(BOB, 1)).toEqual({ cursor: 'p4', items: [] })
    expect(listFollows).toHaveBeenCalledTimes(3)
  })
})

const backlinkPage = (cursor: string | undefined, did: string, rkey: string) => ({
  data: { total: 2, cursor, records: [{ did, collection: 'dev.npmx.collection', rkey }] },
  isStale: false,
  cachedAt: null,
})

describe('CollectionsUtils.getCollectionsContaining', () => {
  it('hydrates backlinks, dedupes, and drops hidden or missing collections', async () => {
    const { utils, constellation } = setup(
      {
        [key(ALICE, RKEY_A)]: record('Alice', [packageSubjectRef('zod')]),
        [key(MALLORY, RKEY_A)]: record('Spam', [packageSubjectRef('zod')]),
      },
      {
        moderation: {
          getHiddenDids: async dids => new Set(dids.filter(did => did === MALLORY)),
          isHidden: async did => did === MALLORY,
        },
      },
    )
    constellation.getBackLinks.mockResolvedValue({
      data: {
        total: 4,
        cursor: 'next',
        records: [
          { did: ALICE, collection: 'dev.npmx.collection', rkey: RKEY_A },
          { did: ALICE, collection: 'dev.npmx.collection', rkey: RKEY_A },
          { did: MALLORY, collection: 'dev.npmx.collection', rkey: RKEY_A },
          { did: BOB, collection: 'dev.npmx.collection', rkey: RKEY_B },
        ],
      },
      isStale: false,
      cachedAt: null,
    })

    const result = await utils.getCollectionsContaining(packageSubjectRef('zod'), 10)

    expect(result.total).toBe(4)
    expect(result.cursor).toBe('next')
    expect(result.items.map(item => item.name)).toEqual(['Alice'])
    expect(constellation.getBackLinks).toHaveBeenCalledWith(
      packageSubjectRef('zod'),
      'dev.npmx.collection',
      'items[].subjectRef',
      10,
      undefined,
      false,
      [],
      0,
    )
  })

  it('drops collections that no longer hold the item', async () => {
    const { utils, constellation } = setup({
      [key(ALICE, RKEY_A)]: record('Edited', [packageSubjectRef('valibot')]),
    })
    constellation.getBackLinks.mockResolvedValueOnce(backlinkPage(undefined, ALICE, RKEY_A))

    const result = await utils.getCollectionsContaining(packageSubjectRef('zod'), 1)

    expect(result.items).toEqual([])
  })

  it('reads past pages that filtering empties', async () => {
    const { utils, constellation } = setup({
      [key(BOB, RKEY_B)]: record('Still has it', [packageSubjectRef('zod')]),
    })
    constellation.getBackLinks
      .mockResolvedValueOnce(backlinkPage('p2', ALICE, RKEY_A))
      .mockResolvedValueOnce(backlinkPage('p3', BOB, RKEY_B))

    const result = await utils.getCollectionsContaining(packageSubjectRef('zod'), 1)

    expect(result).toMatchObject({ cursor: 'p3', items: [{ name: 'Still has it' }] })
    expect(constellation.getBackLinks).toHaveBeenCalledTimes(2)
  })
})

describe('CollectionsUtils.listOwnCollections', () => {
  it('reads every page, not just the first', async () => {
    const listRecords = vi.fn(async (doc: MiniDoc, _limit: number, cursor?: string) => {
      const rkey = cursor ? RKEY_B : RKEY_A
      return {
        cursor: cursor ? undefined : 'c2',
        records: [
          {
            uri: collectionSubjectRef(doc.did, rkey),
            rkey,
            cid: 'cid',
            value: record(rkey, [packageSubjectRef('zod')]) as never,
          },
        ],
      }
    })
    const { utils } = setup({}, { listRecords })
    const collections = await utils.listOwnCollections(ALICE)
    expect(collections.map(c => c.rkey)).toEqual([RKEY_A, RKEY_B])
    expect(listRecords).toHaveBeenLastCalledWith(expect.anything(), 25, 'c2')
  })
})

describe('CollectionsUtils.listUserCollections', () => {
  it('returns summaries with the record key', async () => {
    const { utils } = setup(
      {},
      {
        listRecords: async doc => ({
          cursor: 'c2',
          records: [
            {
              uri: collectionSubjectRef(doc.did, RKEY_A),
              rkey: RKEY_A,
              cid: 'cid',
              value: record('A', [packageSubjectRef('zod')]) as never,
            },
          ],
        }),
      },
    )
    const result = await utils.listUserCollections(ALICE, 20)
    expect(result).toEqual({
      cursor: 'c2',
      items: [expect.objectContaining({ rkey: RKEY_A, name: 'A', itemCount: 1, did: ALICE })],
    })
  })

  it('skips past a page where every record was invalid', async () => {
    const listed = {
      uri: collectionSubjectRef(ALICE, RKEY_A),
      rkey: RKEY_A,
      cid: 'cid',
      value: record('A', []) as never,
    }
    const { utils } = setup(
      {},
      {
        listRecords: async (_doc, _limit, cursor) =>
          cursor ? { records: [listed] } : { cursor: 'c2', records: [] },
      },
    )
    expect((await utils.listUserCollections(ALICE, 20)).items).toHaveLength(1)
  })

  it('returns nothing for hidden accounts', async () => {
    const listRecords = vi.fn()
    const { utils } = setup(
      {},
      {
        listRecords,
        moderation: { getHiddenDids: async () => new Set([MALLORY]), isHidden: async () => true },
      },
    )
    expect(await utils.listUserCollections(MALLORY, 20)).toEqual({ items: [] })
    expect(listRecords).not.toHaveBeenCalled()
  })
})

const label = (val: string, extra: Record<string, unknown> = {}) => ({
  src: BLUESKY_MODERATION_DID,
  val,
  ...extra,
})

describe('AccountModerationUtils', () => {
  it('hides only on Bluesky moderation labels that hide accounts', () => {
    expect(isHiddenByLabels([label('spam')])).toBe(true)
    expect(isHiddenByLabels([label('!hide')])).toBe(true)
    expect(isHiddenByLabels([label('spam', { neg: true })])).toBe(false)
    expect(isHiddenByLabels([label('spam', { exp: '2000-01-01T00:00:00Z' })])).toBe(false)
    expect(isHiddenByLabels([{ src: 'did:plc:someone-else', val: 'spam' }])).toBe(false)
    expect(isHiddenByLabels([label('porn')])).toBe(false)
    expect(isHiddenByLabels(undefined)).toBe(false)
  })

  it('batches lookups, caches results, and fails open', async () => {
    const fetchProfileLabels = vi.fn(async (dids: string[]) =>
      dids.map(did => ({ did, labels: did === MALLORY ? [label('spam')] : [] })),
    )
    const utils = new AccountModerationUtils({ fetchProfileLabels, cache: memoryCache() })

    expect(await utils.getHiddenDids([ALICE, MALLORY, ALICE])).toEqual(new Set([MALLORY]))
    expect(await utils.isHidden(MALLORY)).toBe(true)
    expect(fetchProfileLabels).toHaveBeenCalledTimes(1)
    expect(fetchProfileLabels).toHaveBeenCalledWith([ALICE, MALLORY])

    const failing = new AccountModerationUtils({
      fetchProfileLabels: async () => Promise.reject(new Error('down')),
      cache: memoryCache(),
    })
    expect(await failing.getHiddenDids([MALLORY])).toEqual(new Set())
  })

  it('splits large lookups into batches of 25', async () => {
    const fetchProfileLabels = vi.fn(async (dids: string[]) => dids.map(did => ({ did })))
    const utils = new AccountModerationUtils({ fetchProfileLabels, cache: memoryCache() })
    await utils.getHiddenDids(Array.from({ length: 30 }, (_, i) => `did:plc:${i}`))
    expect(fetchProfileLabels.mock.calls.map(([dids]) => dids.length)).toEqual([25, 5])
  })
})

beforeEach(() => {
  vi.restoreAllMocks()
})
