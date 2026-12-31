import type { SafeFetchOptions } from '@atproto-labs/fetch-node'
import { createSafeFetch } from '@atproto-labs/fetch-node'

// A full `listRecords` page here is at most 100 small like records (tens of
// kB); 512 kB leaves headroom while bounding what a hostile server can stream.
const RESPONSE_MAX_SIZE = 512 * 1024

/**
 * Fetch options for URLs taken from user-controlled atproto data: `miniDoc.pds`
 * or a `did:web` / `https:` identifier passed to the OAuth client.
 *
 * `allowImplicitRedirect` is inherited as `false`, so a request without an
 * explicit `redirect` throws instead of silently following one. Local dev may
 * run a PDS on http/localhost; production stays https, public, standard port.
 */
export const PDS_FETCH_OPTIONS = {
  responseMaxSize: RESPONSE_MAX_SIZE,
  // Covers the whole redirect chain, not each hop.
  timeout: 5_000,
  allowHttp: !!import.meta.dev,
  allowCustomPort: !!import.meta.dev,
  allowPrivateIps: !!import.meta.dev,
} satisfies SafeFetchOptions<unknown>

/**
 * `@atproto/lex` sets `redirect: 'follow'` itself, so the explicit-redirect
 * check passes. Every redirect hop is re-checked by the dispatcher regardless.
 */
export const pdsFetch = createSafeFetch(PDS_FETCH_OPTIONS)

/**
 * `@atproto/oauth-client` omits `redirect` on token and session requests, so it
 * needs implicit following. Hops are still checked by the dispatcher. Token
 * exchange and refresh get the library default budget; a 5s cut-off can burn a
 * rotated refresh token.
 */
export const OAUTH_FETCH_OPTIONS = {
  ...PDS_FETCH_OPTIONS,
  timeout: 10_000,
  allowImplicitRedirect: true,
} satisfies SafeFetchOptions<unknown>

export const oauthFetch = createSafeFetch(OAUTH_FETCH_OPTIONS)
