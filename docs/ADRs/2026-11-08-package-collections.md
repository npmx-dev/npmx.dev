# Package collections on atproto

Status: draft, 2026-12-13.

## Decision

Store each collection as one public, ordered list in its author's atproto repository.
Anyone can publish a collection with a compatible client and PDS.
The author's PDS holds the authoritative record. npmx.dev reads and edits that record
and maintains a separate index for discovery across accounts.

This supersedes the proposal in [#78](https://github.com/npmx-dev/npmx.dev/issues/78)
and covers [#2890](https://github.com/npmx-dev/npmx.dev/issues/2890) and the collection
features in [#951](https://github.com/npmx-dev/npmx.dev/issues/951) and
[#2124](https://github.com/npmx-dev/npmx.dev/issues/2124).

Each collection has one owner. Authors can annotate packages and embed collections
that other people maintain. Version pins, shared editing, and flattened lists
are outside v1. [Bookmarks](https://github.com/npmx-dev/npmx.dev/issues/80)
need a separate design and are also out of scope.

## Record format

The [collection lexicon](../../lexicons/dev/npmx/collection.json) defines
`dev.npmx.collection` with a TID record key. A record requires a non-empty name, a creation
timestamp, and an ordered array of up to 1,000 items. The description is optional.
Each item requires a `subjectRef` and may include a note. Using an object for each
item lets us add optional fields later.

| Field       | Maximum graphemes | Maximum bytes |
| ----------- | ----------------: | ------------: |
| Name        |                64 |           640 |
| Description |               300 |         3,000 |
| Item note   |               140 |           560 |
| Item URI    |                 — |           300 |

Both limits apply. The byte limits leave room for 1,000 annotated items in a single
record. Keeping items together preserves order and lets clients fetch the whole list
with one `getRecord` call. Separate item records would require clients to assemble
and order the list, but would make individual edits cheaper.

### What an item identifies

- **Package.** Use `https://npmx.dev/package/<name>` with the published name verbatim,
  including the slash in scoped names such as `@vue/core`. This matches the identifier
  used for package likes. Constellation matches references by exact string.
- **Collection.** Use `at://<did>/dev.npmx.collection/<tid>`. The DID identifies the
  author even if their handle changes. A page URL such as
  `/collections/<handle>/<rkey>` resolves the handle when someone visits it.

A link follows the included collection as its author edits it. npmx.dev shows a
linked summary with the author and item count. It never recursively expands the
list, so cycles cannot cause endless lookups. Clients that expand links should
detect cycles, stop at two levels, and treat unavailable collections as empty.

### Likes and follows

A [like](../../lexicons/dev/npmx/feed/like.json) recommends a collection. Store its
AT-URI in `dev.npmx.feed.like.subjectRef`. Omit the optional `subject` strong reference
because its CID would pin the like to one revision. This reuses the existing schema.

A [follow](../../lexicons/dev/npmx/graph/follow.json) expresses interest in future
updates. Store the collection AT-URI in `dev.npmx.graph.follow.subject`. Both record
types require `createdAt`.

Authors implicitly follow their own collections. This creates no record and adds
nothing to the public follower count. To track a package, add it to a collection
you follow. Feeds and notifications can use these relationships later.

## Reading and editing

| What the reader wants                            | Where npmx.dev looks                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| One collection                                   | Author's PDS via `getRecord`                                                                   |
| An account's collections or explicit follows     | Account's PDS via `listRecords`                                                                |
| Collections that include a package or collection | Constellation backlinks on `dev.npmx.collection:items[].subjectRef`                            |
| Likes and follows on a collection                | Constellation backlinks on `dev.npmx.feed.like:subjectRef` and `dev.npmx.graph.follow:subject` |
| Recent or popular collections across accounts    | The discovery index described below                                                            |

Treat every record as untrusted. Skip records that fail lexicon validation. If a
valid URI has an unfamiliar form, keep the item in place and mark it unavailable.
Show a placeholder for a missing or hidden collection.

Constellation can lag behind edits. Check that each collection still contains the
requested item before showing it. Backlink totals can include stale or hidden
records, so they can exceed the number of results readers can open.

Show 50 items per page. Fetch package details in one batch from Algolia by exact
name, regardless of the user's search provider (this isn't search!). Fall back to a package link for
missing results. Checking the registry separately for each package would require
up to 50 additional requests per page.

The editor tells authors that collections are public. The npmx.dev server writes
to the author's PDS using their OAuth session. Collection edits require
`repo:dev.npmx.collection` and follows require `repo:dev.npmx.graph.follow`.
Users who lack the relevant scope must grant it before writing.

Each edit replaces the entire record. Pass the CID of the revision being edited
as `swapRecord` to `putRecord` so a stale edit cannot overwrite a newer one.
Duplicating a collection opens a new draft with the same name, description and
items. Saving creates an independent record with no link to the original.

## Discovery across accounts

The proposed `/collections` directory needs to find collections before anyone knows
their URIs. Constellation can find links to a known URI. A relay can list repositories
with collection records via `listReposByCollection`, but querying every repository
on each page load would be too expensive.

Instead, build a discovery index from Jetstream events. Direct links and profile
lists remain usable if indexing stops.

1. Every five minutes, Vercel Cron calls `/api/cron/collections-index` with
   `CRON_SECRET`. Each run has a 180-second budget.
2. Resume from the cursor in Upstash Redis. Read Jetstream commits for collections,
   likes and follows. Use identity events to gauge replay progress when matching
   commits are sparse.
3. Update the collection entries and sorted sets for recent, most liked and most
   followed. Count distinct accounts per indexed collection so duplicate reactions
   from one account carry no extra weight. Save the cursor after applying updates.

An outage longer than Jetstream's replay window can leave the directory incomplete
or stale. Resume from available history. The first run has the same gap: collections
created before the replay window stay out of the directory until they're edited. A
future reconciliation job could enumerate repositories and reread their records to
repair gaps.

At five-minute intervals, the job runs about 8,640 times in 30 days. With 2 GB
allocated, that amounts to 48 GB-hours at 10 seconds per run or 864 GB-hours if
every run hits the cap. CPU, Redis operations and requests for collection counts
on package pages also contribute to cost.

## Moderation and curation

Hide collections from authors with an active Bluesky moderation label of `!hide`,
`!takedown` or `spam`. If the label service is unavailable, npmx.dev continues to
show collections. Account labels can miss abuse confined to npmx, including lists
that promote malicious packages. A reporting flow and a local denylist of DIDs and
collection URIs would let npmx.dev respond directly.

npmx.dev awards the curated badge based on an allowlist of author DIDs, starting
with the npmx account. Authors cannot grant themselves the badge through a record
field. The npmx account could use ordinary collections to maintain category pages
such as “Test runners”.

## References

- [Lexicon style guide](https://atproto.com/guides/lexinomicon) and
  [data validation guide](https://atproto.com/guides/data-validation)
- [Constellation](https://constellation.microcosm.blue/) and
  [Jetstream replay](https://bsky.network/docs/jetstream-replay)
- [Nitro tasks](https://nitro.build/guide/tasks) and
  [Nitro on Vercel](https://nitro.build/deploy/providers/vercel)
