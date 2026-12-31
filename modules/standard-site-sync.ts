import { createHash } from 'node:crypto'
import { glob } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { setTimeout } from 'node:timers/promises'
import {
  Client,
  isAtIdentifierString,
  toDatetimeString,
  XrpcResponseError,
  type AtIdentifierString,
} from '@atproto/lex'
import { PasswordSession } from '@atproto/lex-password-session'
import matter from 'gray-matter'
import { defineNuxtModule, useNuxt, createResolver } from 'nuxt/kit'
import { safeParse } from 'valibot'
import { RawBlogPostSchema, type BlogPostFrontmatter } from '../shared/schemas/blog.ts'
import * as com from '../shared/types/lexicons/com.ts'
import * as site from '../shared/types/lexicons/site.ts'
import { generateBlogTID, npmxPublicationRkey } from '../shared/utils/atproto.ts'
import { NPMX_DEV_DID, NPMX_SITE } from '../shared/utils/constants.ts'

const syncedDocuments = new Map<string, string>()

type BlogPostDocument = Pick<
  BlogPostFrontmatter,
  'title' | 'date' | 'path' | 'tags' | 'draft' | 'description' | 'excerpt'
>

type DocumentToSync = { tid: string; document: site.standard.document.Main }

// TODO: Currently logging quite a lot, can remove some later if we want
/**
 * INFO: Performs all necessary steps to synchronize with atproto for blog uploads
 * All module setup logic is encapsulated in this file so as to make it available during nuxt build-time.
 */
export default defineNuxtModule({
  meta: { name: 'standard-site-sync' },
  async setup() {
    const nuxt = useNuxt()
    const { resolve } = createResolver(import.meta.url)
    const contentDir = resolve('../app/pages/blog')

    const config = getPDSConfig()
    if (!config) return

    const { pdsUrl, handle, password } = config

    // Skip auth during prepare phase (nuxt prepare, nuxt generate --prepare, etc)
    // oxlint-disable-next-line eslint/no-underscore-dangle
    if (nuxt.options._prepare) return

    const pdsPublicClient = new Client({ service: pdsUrl })
    // If set we have a publication record to create
    const possiblePublication = await checkPublication(handle, pdsPublicClient)

    nuxt.hook('build:before', async () => {
      const files = await Array.fromAsync(glob(join(contentDir, '**/*.md')))

      // INFO: Arbitrarily chosen concurrency limit, can be changed if needed
      const concurrencyLimit = 5
      let documentsToSync: DocumentToSync[] = []
      for (let i = 0; i < files.length; i += concurrencyLimit) {
        const batch = files.slice(i, i + concurrencyLimit)
        // Process files in parallel
        let results = await Promise.all(
          batch.map(file =>
            syncFile(file, NPMX_SITE, handle, pdsPublicClient).catch(error =>
              console.error(`[standard-site-sync] Error in ${file}:` + error),
            ),
          ),
        )
        // Filter out docs not needed to sync
        documentsToSync.push(...results.filter(r => r !== undefined))
      }

      if (possiblePublication || documentsToSync.length > 0) {
        try {
          const session = await PasswordSession.login({
            service: pdsUrl,
            identifier: handle,
            password: password,
          })
          const authenticatedClient = new Client(session)
          if (possiblePublication) {
            await authenticatedClient.create(
              site.standard.publication,
              possiblePublication.record,
              {
                rkey: possiblePublication.tid,
              },
            )
            // Wait for the firehose and indexers to catch up if we create a publication
            await setTimeout(2_000)
          }
          if (documentsToSync.length > 0) {
            await syncsiteStandardDocuments(authenticatedClient, documentsToSync)
          }
        } catch (error) {
          console.error(`[standard-site-sync] Error syncing records: ${error}`)
        }
      }
    })
  },
})

// Get config from env vars
function getPDSConfig():
  | { pdsUrl: string; handle: AtIdentifierString; password: string }
  | undefined {
  const pdsUrl = process.env.NPMX_PDS_URL
  if (!pdsUrl) {
    console.warn('[standard-site-sync] NPMX_PDS_URL not set, skipping sync')
    return
  }

  const handle = process.env.NPMX_IDENTIFIER
  const password = process.env.NPMX_APP_PASSWORD

  if (!handle || !password || !isAtIdentifierString(handle)) {
    console.warn('[standard-site-sync] NPMX_IDENTIFIER or NPMX_APP_PASSWORD not set, skipping sync')
    return
  }

  return {
    pdsUrl,
    handle,
    password,
  }
}

async function syncsiteStandardDocuments(client: Client, documentsToSync: DocumentToSync[]) {
  let currentCommit = await client.xrpc(com.atproto.sync.getLatestCommit, {
    params: {
      did: client.assertDid,
    },
  })

  let writes = documentsToSync.map(doc =>
    //this should be an .update but having issues with it, and the records are checked before creating
    com.atproto.repo.applyWrites.create.$build({
      rkey: doc.tid,
      value: doc.document,
      collection: site.standard.document.$nsid,
    }),
  )

  await client.xrpc(com.atproto.repo.applyWrites, {
    body: {
      repo: client.assertDid,
      writes,
      swapCommit: currentCommit.body.cid,
    },
  })

  console.log('[standard-site-sync] synced all new publications')
}

// Schema expects 'path' & frontmatter provides 'slug'
function normalizeBlogFrontmatter(frontmatter: Record<string, unknown>): Record<string, unknown> {
  return {
    ...frontmatter,
    path: typeof frontmatter.slug === 'string' ? `/blog/${frontmatter.slug}` : frontmatter.path,
  }
}

// Keys are sorted to provide a more stable hash
function createContentHash(data: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(data, Object.keys(data as object).sort()))
    .digest('hex')
}

function buildATProtoDocument(data: BlogPostDocument) {
  return site.standard.document.$build({
    site: `at://${NPMX_DEV_DID}/site.standard.publication/${npmxPublicationRkey()}`,
    path: data.path,
    title: data.title,
    description: data.description ?? data.excerpt,
    tags: data.tags,
    // Publish on the record with the current date
    publishedAt: toDatetimeString(new Date()),
  })
}

/*
 * Loads a record to atproto and ensures uniqueness by checking the date the article is published
 * publishedAt is an id that does not change
 * Atomicity is enforced with upsert using publishedAt so we always update existing records instead of creating new ones
 * Clock id(3) provides a deterministic ID
 * WARN: DOES NOT CATCH ERRORS, THIS MUST BE HANDLED
 */
const syncFile = async (
  filePath: string,
  siteUrl: string,
  identifier: AtIdentifierString,
  pdsPublicClient: Client,
) => {
  const { data: frontmatter } = matter.read(filePath)

  const normalizedFrontmatter = normalizeBlogFrontmatter(frontmatter)
  // formats dates to ISO string for records
  if (normalizedFrontmatter['date']) {
    const rawDate = normalizedFrontmatter['date']
    normalizedFrontmatter.date = new Date(
      rawDate instanceof Date ? rawDate : String(rawDate),
    ).toISOString()
  }

  const result = safeParse(RawBlogPostSchema, normalizedFrontmatter)
  if (!result.success) {
    console.warn(`[standard-site-sync] Validation failed for ${filePath}`, result.issues)
    return
  }

  const data = result.output

  // filter drafts
  if (data.draft) {
    if (process.env.DEBUG === 'true') {
      console.debug(`[standard-site-sync] Skipping draft: ${data.path}`)
    }
    return
  }

  const hash = createContentHash(data)

  if (syncedDocuments.get(data.path) === hash) {
    return
  }

  const tid = generateBlogTID(data.date, data.slug)

  let checkForBlogResult = await pdsPublicClient.xrpcSafe(com.atproto.repo.getRecord, {
    params: {
      rkey: tid,
      repo: identifier,
      collection: site.standard.document.$nsid,
    },
  })

  if (checkForBlogResult.success) {
    console.log(`[standard-site-sync]: ${data.title} is already synced`)
    // Every thing is synced can now return
    return
  }
  if (checkForBlogResult instanceof XrpcResponseError) {
    //Means it's not been uploaded and we can do that now
    if (checkForBlogResult.error === 'RecordNotFound') {
      const document = buildATProtoDocument(data)
      return { tid, document }
    }
  }
  // Was another error and need to log it
  console.error('[standard-site-sync]: Error syncing document', checkForBlogResult.error)
}

/**
 * Checks for a site.standard.publication. If not there returns one to create
 * @param identifier
 * @param pdsPublicClient
 * @returns
 */
const checkPublication = async (identifier: AtIdentifierString, pdsPublicClient: Client) => {
  const publicationTid = npmxPublicationRkey()

  //Check to see if we have a publication yet
  const publicationCheck = await pdsPublicClient.xrpcSafe(com.atproto.repo.getRecord, {
    params: {
      repo: identifier,
      collection: site.standard.publication.$nsid,
      rkey: publicationTid,
    },
  })

  if (publicationCheck.success) {
    // We have a publication record
    return
  }

  if (publicationCheck instanceof XrpcResponseError) {
    //Means it's not been uploaded and we can do that now
    if (publicationCheck.error === 'RecordNotFound') {
      return {
        tid: publicationTid,
        record: site.standard.publication.$build({
          name: 'npmx.dev',
          url: 'https://npmx.dev',
          description: 'a fast, modern browser for the npm registry',
          preferences: {
            showInDiscover: true,
          },
        }),
      }
    }
  }
  // Was another error and need to log it
  console.error('[standard-site-sync]: Error syncing document', publicationCheck.error)
  return
}
