/**
 * Public, cacheable like counts for a npm package on npmx
 */
export type PublicPackageLikes = {
  totalLikes: number
  topLikedRank: number | null
}

/**
 * Per-user like status for a npm package on npmx
 */
export type PackageLikeStatus = {
  userHasLiked: boolean
  totalLikes?: number
}

/**
 * Likes for a npm package on npmx
 */
export type PackageLikes = PublicPackageLikes & {
  userHasLiked: boolean
}

/**
 * Approximate number of social posts mentioning a npm package
 */
export type PackageSocialMentionsCount = {
  // Exact unique mention count up to 99, or 99 when capped
  totalMentions: number
  // True when there are more than 99 unique mentions
  isCapped: boolean
}

export type LikesLeaderboardEntry = {
  rank: number
  packageName: string
  subjectRef: string
  totalLikes: number
  packageDescription: string | null
  weeklyDownloads: number | null
  repositoryStars: number | null
  homepagePreviewUrl: string | null
  homepagePreviewWidth: number | null
  homepagePreviewHeight: number | null
  homepageLogoUrl: string | null
  homepageLogoWidth: number | null
  homepageLogoHeight: number | null
}

/** A collection as listed (profile, package page, browse), without resolved items */
export type CollectionSummary = {
  uri: string
  cid: string
  did: string
  handle: string
  rkey: string
  name: string
  description?: string
  itemCount: number
  createdAt: string
}

/** Browse's counts and edit time for a collection, from the Jetstream index. */
export type CollectionStats = {
  likes: number
  follows: number
  /** When the index last saw the record created or edited */
  updatedAt: string
}

export type BrowseCollection = CollectionSummary & { stats: CollectionStats }

export type CollectionUnavailableReason = 'unresolvable' | 'hidden'

export type CollectionItemView =
  | {
      kind: 'package'
      subjectRef: string
      note?: string
      packageName: string
    }
  | {
      kind: 'collection'
      subjectRef: string
      note?: string
      // A summary, not expanded: readers follow the link to see what's in it
      collection: CollectionSummary | null
      unavailableReason?: CollectionUnavailableReason
    }
  | {
      // subjectRef we don't understand; records are untrusted
      kind: 'unknown'
      subjectRef: string
      note?: string
    }

export type CollectionWriteResult = { uri: string; cid: string; did: string; rkey: string }

/** One of the viewer's own collections, with what's in it, for the add-to-collection picker. */
export type OwnCollection = CollectionSummary & { subjectRefs: string[] }

/** Likes or follows of a collection, counted once per account. */
export type ReactionState = {
  total: number
  // False when not logged in. For follows, only about follow records: owners follow their own
  // collections implicitly.
  viewerHas: boolean
}

export type CollectionView = CollectionSummary & {
  items: CollectionItemView[]
  likes: ReactionState
  follows: ReactionState
  // How many other collections include this one
  includedInCount: number
}

/**
 * A shortened DID Doc for AT Protocol accounts
 * Returned by Slingshot's `/xrpc/blue.microcosm.identity.resolveMiniDoc` endpoint
 */
export type MiniDoc = {
  did: string
  handle: string
  pds: string
  signing_key: string
}

/**
 * NPMX Profile details
 * TODO: avatar
 */
export type NPMXProfile = {
  displayName: string
  website?: string
  description?: string
  // If the atproto record exists for the profile
  recordExists: boolean
  handle?: string
}
