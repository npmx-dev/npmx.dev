import type { NpmSearchResult } from '#shared/types'
import type { CollectionSummary, CollectionView } from '#shared/types/social'
import { http, HttpResponse } from 'msw'

export const mockCollectionHandle = 'mock-steward'
const mockCollectionDid = `did:plc:${mockCollectionHandle}`
export const mockCollectionRkey = '3m5k5baifas2a'

export const mockCollectionSummary: CollectionSummary = {
  uri: `at://${mockCollectionDid}/dev.npmx.collection/${mockCollectionRkey}`,
  cid: 'bafyreimockcid',
  did: mockCollectionDid,
  handle: mockCollectionHandle,
  rkey: mockCollectionRkey,
  name: 'Arg parsers',
  description: 'CLI argument parsers worth knowing, from batteries-included to tiny.',
  itemCount: 4,
  createdAt: '2026-11-01T00:00:00.000Z',
}

const mockCard = (name: string, description: string, weekly: number): NpmSearchResult => ({
  package: {
    name,
    version: '1.0.0',
    description,
    date: '2026-10-01T00:00:00.000Z',
    links: {},
    license: 'MIT',
  },
  downloads: { weekly },
})

/** Card metadata for the packages in `mockCollection` that Algolia knows about. */
export const mockPackageCards = new Map(
  [
    mockCard('commander', 'the complete solution for node.js command-line programs', 180_000_000),
    mockCard('citty', 'Elegant CLI Builder', 4_000_000),
  ].map(card => [card.package.name, card]),
)

export const mockCollection: CollectionView = {
  ...mockCollectionSummary,
  likes: { total: 12, viewerHas: false },
  follows: { total: 5, viewerHas: false },
  includedInCount: 2,
  items: [
    {
      kind: 'package',
      subjectRef: 'https://npmx.dev/package/commander',
      packageName: 'commander',
      note: 'The default choice. Mature and well documented.',
    },
    {
      kind: 'package',
      subjectRef: 'https://npmx.dev/package/citty',
      packageName: 'citty',
      note: 'Tiny and typed, from UnJS.',
    },
    {
      kind: 'package',
      subjectRef: 'https://npmx.dev/package/not-a-real-parser',
      packageName: 'not-a-real-parser',
    },
    {
      kind: 'collection',
      subjectRef: 'at://did:plc:other/dev.npmx.collection/3m5k5baifas2b',
      note: 'For prompts rather than flags.',
      collection: {
        ...mockCollectionSummary,
        did: 'did:plc:other',
        handle: 'other.dev',
        rkey: '3m5k5baifas2b',
        name: 'Interactive prompts',
        description: undefined,
        itemCount: 2,
      },
    },
    {
      kind: 'collection',
      subjectRef: 'at://did:plc:spammer/dev.npmx.collection/3m5k5baifas2c',
      collection: null,
      unavailableReason: 'hidden',
    },
  ],
}

export const mockCollectionHandler = http.get(`/api/social/collections/:identifier/:rkey`, () =>
  HttpResponse.json(mockCollection),
)

/** Card metadata for collection pages, as Algolia returns it: null for a package it doesn't have. */
export const mockPackageCardsHandler = http.post<never, { requests: { objectID: string }[] }>(
  'https://*.algolia.net/1/indexes/*/objects',
  async ({ request }) => {
    const { requests } = await request.json()
    const results = requests.map(({ objectID }) => {
      const card = mockPackageCards.get(objectID)
      if (!card) return null
      const { name, version, description, license, date } = card.package
      return {
        objectID,
        name,
        version,
        description,
        license,
        modified: Date.parse(date),
        owners: null,
        downloadsLast30Days: (card.downloads?.weekly ?? 0) * 4.3,
      }
    })
    return HttpResponse.json({ results })
  },
)

export const mockCollectionLikeHandlers = [
  http.post(`/api/social/collections/:identifier/:rkey/like`, () =>
    HttpResponse.json({ total: mockCollection.likes.total + 1, viewerHas: true }),
  ),
  http.delete(`/api/social/collections/:identifier/:rkey/like`, () =>
    HttpResponse.json({ total: mockCollection.likes.total, viewerHas: false }),
  ),
]

export const mockCollectionFollowHandlers = [
  http.post(`/api/social/collections/:identifier/:rkey/follow`, () =>
    HttpResponse.json({ total: mockCollection.follows.total + 1, viewerHas: true }),
  ),
  http.delete(`/api/social/collections/:identifier/:rkey/follow`, () =>
    HttpResponse.json({ total: mockCollection.follows.total, viewerHas: false }),
  ),
]
