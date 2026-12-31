import type { CacheAdapter } from '#server/utils/cache/shared'
import type { MiniDoc } from '#shared/types/social'
import { describe, expect, it, vi } from 'vite-plus/test'
import { collectionSubjectRef, packageSubjectRef } from '#shared/utils/constants'

const { CollectionsUtils } = await import('#server/utils/atproto/utils/collections')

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
  const fetchRecord = vi.fn(async (doc: MiniDoc, rkey: string) => {
    const value = records[key(doc.did, rkey)]
    return value ? { uri: collectionSubjectRef(doc.did, rkey), cid: `cid-${rkey}`, value } : null
  })
  const deps: Deps = {
    cache: memoryCache(),
    resolveIdentity: async identifier => miniDoc(identifier),
    fetchRecord,
    listRecords: async () => ({ records: [] }),
    ...overrides,
  }
  return { utils: new CollectionsUtils(deps), fetchRecord }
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

  it('marks unresolvable nested collections', async () => {
    const { utils } = setup({
      [key(ALICE, RKEY_A)]: record('A', [collectionSubjectRef(BOB, RKEY_C)]),
    })

    const view = await utils.getCollection(ALICE, RKEY_A)

    expect(view?.items).toEqual([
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

  it('caches records, including misses', async () => {
    const { utils, fetchRecord } = setup({ [key(ALICE, RKEY_A)]: record('A', []) })
    await utils.getCollection(ALICE, RKEY_A)
    await utils.getCollection(ALICE, RKEY_A)
    await utils.getCollection(ALICE, RKEY_B)
    await utils.getCollection(ALICE, RKEY_B)
    expect(fetchRecord).toHaveBeenCalledTimes(2)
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
})
