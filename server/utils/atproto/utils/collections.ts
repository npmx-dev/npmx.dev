import type { CacheAdapter } from '#server/utils/cache/shared'
import type {
  CollectionItemView,
  CollectionSummary,
  CollectionUnavailableReason,
  CollectionView,
  MiniDoc,
  OwnCollection,
  ReactionState,
} from '#shared/types/social'
import type { Backlink, Constellation } from '#shared/utils/constellation'
import { createSafeFetch } from '@atproto-labs/fetch-node'
import { Client } from '@atproto/lex'
import { createError } from 'nuxt/server'
import { PDS_FETCH_OPTIONS, pdsFetch } from '#server/utils/atproto/pds-fetch'
import { IdentityUtils } from '#server/utils/atproto/utils/identity'
import { createUncachedConstellation } from '#server/utils/atproto/utils/likes'
import { getCacheAdapter } from '#server/utils/cache/adapter'
import * as com from '#shared/types/lexicons/com'
import * as dev from '#shared/types/lexicons/dev'
import { mapWithConcurrency } from '#shared/utils/async'
import { accountIdentifier, parseSubjectRef } from '#shared/utils/collections'
import { CACHE_MAX_AGE_ONE_MINUTE, collectionSubjectRef } from '#shared/utils/constants'
import { AccountModerationUtils } from './moderation'

const HEADERS = { 'User-Agent': 'npmx' }
const COLLECTION_NSID = dev.npmx.collection.$nsid
const ITEMS_PATH = 'items[].subjectRef'

// Records that point at a collection and are counted once per account.
const REACTIONS = {
  like: { nsid: dev.npmx.feed.like.$nsid, path: 'subjectRef' },
  follow: { nsid: dev.npmx.graph.follow.$nsid, path: 'subject' },
} as const
export type Reaction = keyof typeof REACTIONS

const CACHE_PREFIX = 'atproto-collections:'
const CACHE_RECORD_KEY = (did: string, rkey: string) => `${CACHE_PREFIX}${did}:${rkey}:record`
const CACHE_REACTION_TOTAL_KEY = (reaction: Reaction, uri: string) =>
  `${CACHE_PREFIX}${uri}:${reaction}:total`
const CACHE_VIEWER_REACTION_KEY = (reaction: Reaction, uri: string, did: string) =>
  `${CACHE_PREFIX}${uri}:${reaction}:${did}`
const CACHE_CONTAINING_COUNT_KEY = (subjectRef: string) =>
  `${CACHE_PREFIX}${subjectRef}:containing:total`
const CACHE_MAX_AGE = CACHE_MAX_AGE_ONE_MINUTE * 5

// The owner's PDS is whatever their DID doc says, so it may be slow or hostile.
const PDS_TIMEOUT_MS = 5_000
// pdsFetch's 512 kB suits small records. A collection can reach ~1 MB, or ~4 MB if its notes are
// full of characters JSON escapes.
const recordFetch = createSafeFetch({ ...PDS_FETCH_OPTIONS, responseMaxSize: 4 * 1024 * 1024 })
// Sized so a page of large but realistic collections fits
const LIST_PAGE_SIZE = 25
// Parsing takes many times this much memory, and anyone can point us at a PDS that fills it
const listFetch = createSafeFetch({ ...PDS_FETCH_OPTIONS, responseMaxSize: 8 * 1024 * 1024 })
// Up to 1000: bounds the request for an account with a huge number of collections
const MAX_OWN_COLLECTION_PAGES = 1000 / LIST_PAGE_SIZE
const MAX_EMPTY_PAGES = 3
const RESOLVE_CONCURRENCY = 16
// A collection can include up to 1,000 others on slow PDSes; past this, the rest show unavailable
const RESOLVE_BUDGET_MS = 10_000

export type StoredRecord = { uri: string; cid: string; value: dev.npmx.collection.Main }
type ListedRecord = StoredRecord & { rkey: string }

export type CollectionsDeps = {
  constellation: Pick<Constellation, 'getBackLinks' | 'getLinksDistinctDids'>
  cache: CacheAdapter
  resolveIdentity: (identifier: string) => Promise<MiniDoc>
  /** Raw record from the owner's PDS, or null when it doesn't exist. Not yet validated. */
  fetchRecord: (
    miniDoc: MiniDoc,
    rkey: string,
  ) => Promise<{ uri: string; cid: string; value: unknown } | null>
  listRecords: (
    miniDoc: MiniDoc,
    limit: number,
    cursor?: string,
  ) => Promise<{ cursor?: string; records: ListedRecord[] }>
  /** The account's follow records, with subjects not yet validated. */
  listFollows: (
    miniDoc: MiniDoc,
    limit: number,
    cursor?: string,
  ) => Promise<{ cursor?: string; records: { rkey: string; subject: string }[] }>
  moderation: Pick<AccountModerationUtils, 'getHiddenDids' | 'isHidden'>
}

export type IndexedCollection = Omit<CollectionSummary, 'handle'>

/** A record's listing fields, as browse indexes them and summaries show them. */
export function toCollectionFields(
  did: string,
  rkey: string,
  cid: string,
  value: dev.npmx.collection.Main,
): IndexedCollection {
  return {
    uri: collectionSubjectRef(did, rkey),
    cid,
    did,
    rkey,
    name: value.name,
    description: value.description,
    itemCount: value.items.length,
    createdAt: value.createdAt,
  }
}

export type Paginated<T> = { cursor?: string; total?: number; items: T[] }

// Filtering can empty a whole page; the UI reads an empty page as the end, stranding later ones
export async function skipEmptyPages<T>(
  cursor: string | undefined,
  fetchPage: (cursor?: string) => Promise<Paginated<T>>,
): Promise<Paginated<T>> {
  let page = await fetchPage(cursor)
  for (let tries = 1; !page.items.length && page.cursor && tries < MAX_EMPTY_PAGES; tries++) {
    page = await fetchPage(page.cursor)
  }
  return page
}

function toSummary(miniDoc: MiniDoc, rkey: string, stored: StoredRecord): CollectionSummary {
  return {
    ...toCollectionFields(miniDoc.did, rkey, stored.cid, stored.value),
    handle: accountIdentifier(miniDoc),
  }
}

function defaultDeps(): CollectionsDeps {
  const identity = new IdentityUtils()
  return {
    // CollectionsUtils caches what it needs
    constellation: createUncachedConstellation(),
    cache: getCacheAdapter('generic'),
    resolveIdentity: identifier => identity.getMiniDoc(identifier) as Promise<MiniDoc>,
    fetchRecord: async (miniDoc, rkey) => {
      const client = new Client({ service: miniDoc.pds, fetch: recordFetch }, { headers: HEADERS })
      const response = await client.xrpcSafe(com.atproto.repo.getRecord, {
        params: {
          repo: miniDoc.did as `did:${string}:${string}`,
          collection: COLLECTION_NSID,
          rkey,
        },
        signal: AbortSignal.timeout(PDS_TIMEOUT_MS),
      })
      if (response.success) {
        const { uri, cid, value } = response.body
        return cid ? { uri, cid, value } : null
      }
      if (response.error === 'RecordNotFound') return null
      throw createError({ status: 502, message: `Failed to fetch collection from PDS` })
    },
    listRecords: async (miniDoc, limit, cursor) => {
      const pageSize = Math.min(limit, LIST_PAGE_SIZE)
      const client = new Client({ service: miniDoc.pds, fetch: listFetch }, { headers: HEADERS })
      const result = await client.list(dev.npmx.collection, {
        repo: miniDoc.did as `did:${string}:${string}`,
        limit: pageSize,
        cursor,
        signal: AbortSignal.timeout(PDS_TIMEOUT_MS),
      })
      return {
        // PDSes return a cursor even on the last page; a short page means there's no more
        cursor: result.records.length < pageSize ? undefined : result.cursor,
        // Invalid records come from other clients; skip them rather than fail the list
        records: result.records.flatMap(record => {
          const rkey = record.uri.split('/').pop()
          if (!record.valid || !rkey) return []
          const uri = collectionSubjectRef(miniDoc.did, rkey)
          return [{ uri, rkey, cid: record.cid, value: record.value }]
        }),
      }
    },
    listFollows: async (miniDoc, limit, cursor) => {
      const client = new Client({ service: miniDoc.pds, fetch: pdsFetch }, { headers: HEADERS })
      const result = await client.list(dev.npmx.graph.follow, {
        repo: miniDoc.did as `did:${string}:${string}`,
        limit,
        cursor,
        signal: AbortSignal.timeout(PDS_TIMEOUT_MS),
      })
      return {
        cursor: result.cursor,
        records: result.records.flatMap(record => {
          const rkey = record.uri.split('/').pop()
          return record.valid && rkey ? [{ rkey, subject: record.value.subject }] : []
        }),
      }
    },
    moderation: new AccountModerationUtils(),
  }
}

/**
 * Reads dev.npmx.collection records from any PDS and resolves them into views.
 * Every record is untrusted: it may come from any client, so it is validated on read.
 */
export class CollectionsUtils {
  private readonly deps: CollectionsDeps

  constructor(deps?: CollectionsDeps) {
    this.deps = deps ?? defaultDeps()
  }

  // Wrapped in an object: RedisCacheAdapter treats falsy values (null, 0, false) as misses
  private async cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = await this.deps.cache.get<{ value: T }>(key)
    if (hit) return hit.value
    const value = await load()
    // A write may have cached a newer record while the PDS fetch was in flight; don't clobber it
    const raced = await this.deps.cache.get<{ value: T }>(key)
    if (raced) return raced.value
    await this.setCached(key, value)
    return value
  }

  private async setCached<T>(key: string, value: T) {
    await this.deps.cache.set(key, { value }, CACHE_MAX_AGE)
  }

  /** Validated record from cache or the owner's PDS; null when missing or invalid. */
  getStoredRecord(miniDoc: MiniDoc, rkey: string): Promise<StoredRecord | null> {
    return this.cached(CACHE_RECORD_KEY(miniDoc.did, rkey), async () => {
      const raw = await this.deps.fetchRecord(miniDoc, rkey)
      const result = raw && dev.npmx.collection.$safeValidate(raw.value)
      if (!raw || !result?.success) return null
      // Not `raw.uri`: a hostile PDS could claim another account's collection
      return { uri: collectionSubjectRef(miniDoc.did, rkey), cid: raw.cid, value: result.value }
    })
  }

  /** Unvalidated record straight from the PDS, bypassing the cache. For read-modify-write. */
  async fetchRawRecord(miniDoc: MiniDoc, rkey: string) {
    return await this.deps.fetchRecord(miniDoc, rkey)
  }

  /** Makes the next read go back to the PDS. */
  async clearStoredRecord(did: string, rkey: string) {
    await this.deps.cache.delete(CACHE_RECORD_KEY(did, rkey))
  }

  /** Call after writing a record so the next read sees it. */
  async setStoredRecord(did: string, rkey: string, stored: Omit<StoredRecord, 'uri'> | null) {
    // Built here, not taken from the PDS's write response, for the same reason as on read
    const record = stored && { ...stored, uri: collectionSubjectRef(did, rkey) }
    await this.setCached(CACHE_RECORD_KEY(did, rkey), record)
  }

  async getCollection(
    identifier: string,
    rkey: string,
    viewerDid?: string,
  ): Promise<CollectionView | null> {
    const miniDoc = await this.deps.resolveIdentity(identifier)
    if (await this.deps.moderation.isHidden(miniDoc.did)) return null
    const stored = await this.getStoredRecord(miniDoc, rkey)
    if (!stored) return null

    const deadline = Date.now() + RESOLVE_BUDGET_MS
    const [items, likes, follows, includedInCount] = await Promise.all([
      mapWithConcurrency(
        stored.value.items,
        item => this.resolveItem(item.subjectRef, item.note, deadline),
        RESOLVE_CONCURRENCY,
      ),
      this.getReaction('like', stored.uri, viewerDid),
      this.getReaction('follow', stored.uri, viewerDid),
      this.countCollectionsContaining(stored.uri),
    ])
    return { ...toSummary(miniDoc, rkey, stored), items, likes, follows, includedInCount }
  }

  async getReaction(reaction: Reaction, uri: string, viewerDid?: string): Promise<ReactionState> {
    const [total, viewerRecord] = await Promise.all([
      this.getReactionTotal(reaction, uri),
      viewerDid ? this.getViewerReaction(reaction, uri, viewerDid) : null,
    ])
    return { total, viewerHas: viewerRecord !== null }
  }

  getReactionTotal(reaction: Reaction, uri: string): Promise<number> {
    const { nsid, path } = REACTIONS[reaction]
    return this.cached(CACHE_REACTION_TOTAL_KEY(reaction, uri), async () => {
      const { data } = await this.deps.constellation.getLinksDistinctDids(
        uri,
        nsid,
        `.${path}`,
        1,
        undefined,
        0,
      )
      return data.total
    })
  }

  /** The viewer's like or follow record for a collection, or null. */
  getViewerReaction(reaction: Reaction, uri: string, viewerDid: string): Promise<Backlink | null> {
    return this.cached(CACHE_VIEWER_REACTION_KEY(reaction, uri, viewerDid), async () => {
      const [record] = await this.listViewerReactions(reaction, uri, viewerDid, 1)
      return record ?? null
    })
  }

  /** Uncached: every like or follow record the viewer has for a collection. */
  async listViewerReactions(
    reaction: Reaction,
    uri: string,
    viewerDid: string,
    limit = 100,
  ): Promise<Backlink[]> {
    const { nsid, path } = REACTIONS[reaction]
    const { data } = await this.deps.constellation.getBackLinks(
      uri,
      nsid,
      path,
      limit,
      undefined,
      false,
      [[viewerDid]],
      0,
    )
    return data.records
  }

  // Constellation takes a few seconds to see a new record, so writes update the cache directly,
  // as PackageLikesUtils does for packages. `totalBefore` must be read before the PDS write, or a
  // refresh that already saw it would be counted twice.
  async recordReaction(
    reaction: Reaction,
    uri: string,
    viewerDid: string,
    rkey: string,
    totalBefore: number,
  ): Promise<ReactionState> {
    const backlink: Backlink = { did: viewerDid, collection: REACTIONS[reaction].nsid, rkey }
    const total = totalBefore + 1
    await Promise.all([
      this.setCached(CACHE_VIEWER_REACTION_KEY(reaction, uri, viewerDid), backlink),
      this.setCached(CACHE_REACTION_TOTAL_KEY(reaction, uri), total),
    ])
    return { total, viewerHas: true }
  }

  async recordUnreaction(
    reaction: Reaction,
    uri: string,
    viewerDid: string,
    totalBefore: number,
  ): Promise<ReactionState> {
    const total = Math.max(totalBefore - 1, 0)
    await Promise.all([
      this.setCached(CACHE_VIEWER_REACTION_KEY(reaction, uri, viewerDid), null),
      this.setCached(CACHE_REACTION_TOTAL_KEY(reaction, uri), total),
    ])
    return { total, viewerHas: false }
  }

  // Included collections resolve to a summary, not their items, so a view's work is bounded by
  // its own item count with no recursion, depth limit or cycle detection.
  private async resolveItem(
    subjectRef: string,
    note: string | undefined,
    deadline: number,
  ): Promise<CollectionItemView> {
    const subject = parseSubjectRef(subjectRef)
    if (!subject) return { kind: 'unknown', subjectRef, note }

    if (subject.kind === 'package') {
      return { kind: 'package', subjectRef, note, packageName: subject.packageName }
    }

    const unavailable = (unavailableReason: CollectionUnavailableReason) =>
      ({ kind: 'collection', subjectRef, note, collection: null, unavailableReason }) as const
    const remaining = deadline - Date.now()
    if (remaining <= 0) return unavailable('unresolvable')

    const lookup = async (): Promise<CollectionItemView> => {
      const miniDoc = await this.deps.resolveIdentity(subject.did)
      if (await this.deps.moderation.isHidden(miniDoc.did)) return unavailable('hidden')
      const stored = await this.getStoredRecord(miniDoc, subject.rkey)
      if (!stored) return unavailable('unresolvable')
      return {
        kind: 'collection',
        subjectRef,
        note,
        collection: toSummary(miniDoc, subject.rkey, stored),
      }
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const timedOut = new Promise<CollectionItemView>(resolve => {
      timer = setTimeout(() => resolve(unavailable('unresolvable')), remaining)
    })
    try {
      return await Promise.race([lookup(), timedOut])
    } catch {
      return unavailable('unresolvable')
    } finally {
      clearTimeout(timer)
    }
  }

  async listUserCollections(
    identifier: string,
    limit: number,
    cursor?: string,
  ): Promise<Paginated<CollectionSummary>> {
    const miniDoc = await this.deps.resolveIdentity(identifier)
    if (await this.deps.moderation.isHidden(miniDoc.did)) return { items: [] }
    return await skipEmptyPages(cursor, async pageCursor => {
      const { cursor: next, records } = await this.deps.listRecords(miniDoc, limit, pageCursor)
      return {
        cursor: next,
        items: records.map(record => toSummary(miniDoc, record.rkey, record)),
      }
    })
  }

  /** Up to 1000 of a user's collections with their items, straight from their PDS. */
  async listOwnCollections(did: string): Promise<OwnCollection[]> {
    const miniDoc = await this.deps.resolveIdentity(did)
    const records: ListedRecord[] = []
    let cursor: string | undefined
    for (let page = 0; page < MAX_OWN_COLLECTION_PAGES; page++) {
      const result = await this.deps.listRecords(miniDoc, LIST_PAGE_SIZE, cursor)
      records.push(...result.records)
      cursor = result.cursor
      if (!cursor) break
    }
    return records.map(record =>
      Object.assign(toSummary(miniDoc, record.rkey, record), {
        subjectRefs: record.value.items.map(item => item.subjectRef),
      }),
    )
  }

  /** Collections the account follows, newest follow first. Unresolvable subjects are dropped. */
  async listFollowedCollections(
    identifier: string,
    limit: number,
    cursor?: string,
  ): Promise<Paginated<CollectionSummary>> {
    const miniDoc = await this.deps.resolveIdentity(identifier)
    if (await this.deps.moderation.isHidden(miniDoc.did)) return { items: [] }
    return await skipEmptyPages(cursor, async pageCursor => {
      const { cursor: nextCursor, records } = await this.deps.listFollows(
        miniDoc,
        limit,
        pageCursor,
      )
      const subjects = new Map<string, { did: string; rkey: string }>()
      for (const record of records) {
        const subject = parseSubjectRef(record.subject)
        if (subject?.kind === 'collection') subjects.set(subject.uri, subject)
      }
      return {
        cursor: nextCursor,
        items: await this.hydrate([...subjects.values()], async (owner, subject) => {
          const stored = await this.getStoredRecord(owner, subject.rkey)
          return stored && toSummary(owner, subject.rkey, stored)
        }),
      }
    })
  }

  /**
   * Collections whose items reference `subjectRef` (a package URL or a collection AT-URI).
   * `total` is Constellation's raw count, so it may include hidden or invalid collections.
   */
  async getCollectionsContaining(
    subjectRef: string,
    limit: number,
    cursor?: string,
  ): Promise<Paginated<CollectionSummary>> {
    return await skipEmptyPages(cursor, async pageCursor => {
      const { data } = await this.deps.constellation.getBackLinks(
        subjectRef,
        COLLECTION_NSID,
        ITEMS_PATH,
        limit,
        pageCursor,
        false,
        [],
        0,
      )
      return {
        cursor: data.cursor,
        total: data.total,
        items: await this.hydrateBacklinks(data.records, subjectRef),
      }
    })
  }

  countCollectionsContaining(subjectRef: string): Promise<number> {
    return this.cached(CACHE_CONTAINING_COUNT_KEY(subjectRef), async () => {
      const { data } = await this.deps.constellation.getBackLinks(
        subjectRef,
        COLLECTION_NSID,
        ITEMS_PATH,
        1,
        undefined,
        false,
        [],
        0,
      )
      return data.total
    })
  }

  private hydrateBacklinks(
    backlinks: Backlink[],
    subjectRef: string,
  ): Promise<CollectionSummary[]> {
    const unique = new Map(
      backlinks.map(link => [collectionSubjectRef(link.did, link.rkey), link]),
    ).values()
    return this.hydrate([...unique], async (miniDoc, link) => {
      const stored = await this.getStoredRecord(miniDoc, link.rkey)
      // Constellation lags edits, so it can still list a collection that dropped the item
      if (!stored?.value.items.some(item => item.subjectRef === subjectRef)) return null
      return toSummary(miniDoc, link.rkey, stored)
    })
  }

  /**
   * Turns entries into summaries via `build`, dropping hidden authors and any entry whose author
   * no longer resolves (deleted, deactivated) or that `build` rejects.
   */
  async hydrate<T extends { did: string }, S extends CollectionSummary = CollectionSummary>(
    entries: T[],
    build: (miniDoc: MiniDoc, entry: T) => Promise<S | null> | S,
  ): Promise<S[]> {
    const hidden = await this.deps.moderation.getHiddenDids(entries.map(entry => entry.did))
    const summaries = await Promise.all(
      entries
        .filter(entry => !hidden.has(entry.did))
        .map(async entry => {
          try {
            return await build(await this.deps.resolveIdentity(entry.did), entry)
          } catch {
            return null
          }
        }),
    )
    return summaries.filter(summary => summary !== null)
  }
}
