import type { H3Event } from 'nitro/h3'
import type { CachedFetchResult } from '#shared/utils/fetch-cache-config'
import process from 'node:process'
import { definePlugin } from 'nitro'
import { useKV } from 'nitro/kv'
import { createError } from 'nuxt/server'
import { createFetch } from 'ofetch'
import { isExactVersion } from '#shared/utils/npm'
import { parsePackageSpec } from '#shared/utils/parse-package-param'

/**
 * Test fixtures plugin for CI environments.
 *
 * This plugin intercepts all cachedFetch calls and serves pre-recorded fixture data
 * instead of hitting the real npm API.
 *
 * This ensures:
 * - Tests are deterministic and don't depend on external API availability
 * - We don't hammer the npm registry during CI runs
 * - Tests run faster with no network latency
 *
 * Set NUXT_TEST_FIXTURES_VERBOSE=true for detailed logging.
 */

const VERBOSE = process.env.NUXT_TEST_FIXTURES_VERBOSE === 'true'

const BLUESKY_EMBED_DID = 'did:plc:2gkh62xvzokhlf6li4ol3b3d'

const FIXTURE_PATHS = {
  packument: 'npm-registry:packuments',
  search: 'npm-registry:search',
  org: 'npm-registry:orgs',
  downloads: 'npm-api:downloads',
  user: 'users',
  esmHeaders: 'esm-sh:headers',
  esmTypes: 'esm-sh:types',
  githubContributors: 'github:contributors.json',
  githubContributorsStats: 'github:contributors-stats.json',
  jsdelivr: 'jsdelivr',
  jsdelivrCdn: 'jsdelivr-cdn',
  unghReleases: 'ungh:releases',
} as const

type FixtureType = keyof typeof FIXTURE_PATHS

interface FixtureMatch {
  type: FixtureType
  name: string
}

interface MockResult {
  data: unknown
}

function getFixturePath(type: FixtureType, name: string): string {
  const dir = FIXTURE_PATHS[type]
  let filename: string

  switch (type) {
    case 'packument':
    case 'downloads':
      filename = `${name}.json`
      break
    case 'search':
      filename = `${name.replace(/:/g, '-')}.json`
      break
    case 'org':
    case 'user':
      filename = `${name}.json`
      break
    default:
      filename = `${name}.json`
  }

  return `${dir}:${filename.replace(/\//g, ':')}`
}

/**
 * Package with fabricated security findings in fixture mode, so e2e tests can
 * exercise non-empty vulnerability/supply-chain states (OSV+Socket merging,
 * reachability, source tags). Keyed by name only to be robust to version
 * drift. No other fixture package depends on it.
 */
const SECURITY_FIXTURE_PACKAGE = 'is-odd'

/** GHSA reported by both OSV and Socket (exercises merge/dedup) */
const SECURITY_FIXTURE_SHARED_GHSA = 'GHSA-npmx-test-0001'
/** GHSA reported only by Socket (exercises socket-only findings) */
const SECURITY_FIXTURE_SOCKET_GHSA = 'GHSA-npmx-test-0002'

function parseJsonBody(body: unknown): unknown {
  if (typeof body !== 'string') return body ?? null
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}

function mockOsvBatchResults(body: unknown): { results: Array<{ vulns?: unknown[] }> } {
  const parsed = parseJsonBody(body) as {
    queries?: Array<{ package?: { name?: string } }>
  } | null
  const queries = parsed?.queries ?? []
  return {
    results: queries.map(query =>
      query?.package?.name === SECURITY_FIXTURE_PACKAGE
        ? { vulns: [{ id: SECURITY_FIXTURE_SHARED_GHSA, modified: '2024-01-01T00:00:00Z' }] }
        : {},
    ),
  }
}

function mockOsvQueryResult(body: unknown): { vulns: unknown[] } {
  const parsed = parseJsonBody(body) as { package?: { name?: string } } | null
  if (parsed?.package?.name !== SECURITY_FIXTURE_PACKAGE) return { vulns: [] }
  return {
    vulns: [
      {
        id: SECURITY_FIXTURE_SHARED_GHSA,
        summary: 'Test fixture vulnerability (shared between OSV and Socket)',
        modified: '2024-01-01T00:00:00Z',
        aliases: ['CVE-2024-00001'],
        database_specific: { severity: 'HIGH' },
        affected: [
          {
            package: { ecosystem: 'npm', name: SECURITY_FIXTURE_PACKAGE },
            ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '99.0.0' }] }],
          },
        ],
      },
    ],
  }
}

function mockSocketPurlArtifacts(body: unknown): unknown[] {
  const parsed = parseJsonBody(body) as { components?: Array<{ purl?: string }> } | null
  const components = parsed?.components ?? []
  const fixturePurl = components.find(component =>
    component?.purl?.startsWith(`pkg:npm/${SECURITY_FIXTURE_PACKAGE}@`),
  )?.purl
  if (!fixturePurl) return []

  const version = fixturePurl.split('@').pop() ?? '0.0.0'

  return [
    {
      type: 'npm',
      name: SECURITY_FIXTURE_PACKAGE,
      version,
      alerts: [
        {
          key: 'fixture-alert-shared',
          type: 'cve',
          severity: 'high',
          category: 'vulnerability',
          props: {
            ghsaId: SECURITY_FIXTURE_SHARED_GHSA,
            cveId: 'CVE-2024-00001',
            title: 'Test fixture vulnerability (shared between OSV and Socket)',
            reachability: 'reachable',
          },
        },
        {
          key: 'fixture-alert-socket-only',
          type: 'mediumCVE',
          severity: 'medium',
          category: 'vulnerability',
          props: {
            ghsaId: SECURITY_FIXTURE_SOCKET_GHSA,
            title: 'Test fixture vulnerability (Socket only)',
            reachability: 'unreachable',
          },
        },
        {
          key: 'fixture-alert-troll',
          type: 'troll',
          severity: 'medium',
          category: 'supplyChainRisk',
          props: {},
        },
      ],
    },
  ]
}

function getMockForUrl(url: string, requestBody?: unknown): MockResult | null {
  const urlObj = URL.parse(url)
  if (!urlObj) return null

  const { host, pathname, searchParams } = urlObj

  // OSV API - empty results except for the designated security fixture package
  if (host === 'api.osv.dev') {
    if (pathname === '/v1/querybatch') {
      return { data: mockOsvBatchResults(requestBody) }
    }
    if (pathname.startsWith('/v1/query')) {
      return { data: mockOsvQueryResult(requestBody) }
    }
  }

  // Socket batch purl API - artifacts only for the security fixture package
  if (host === 'api.socket.dev' && /^\/v0\/orgs\/[^/]+\/purl$/.test(pathname)) {
    return { data: mockSocketPurlArtifacts(requestBody) }
  }

  // JSR registry - return null (npm packages aren't on JSR)
  if (host === 'jsr.io' && pathname.endsWith('/meta.json')) {
    return { data: null }
  }

  // Bundlephobia API - return mock size data
  if (host === 'bundlephobia.com' && pathname === '/api/size') {
    const packageSpec = searchParams.get('package')
    if (packageSpec) {
      return {
        data: {
          name: packageSpec.split('@')[0],
          size: 12345,
          gzip: 4567,
          dependencyCount: 3,
        },
      }
    }
  }

  // Gravatar API - return 404 (avatars not needed in tests)
  if (host === 'www.gravatar.com') {
    return { data: null }
  }

  // npm attestations API - return empty attestations (provenance not needed in tests)
  if (host === 'registry.npmjs.org' && pathname.startsWith('/-/npm/v1/attestations/')) {
    return { data: { attestations: [] } }
  }

  // Constellation API - return empty results for link queries
  if (host === 'constellation.microcosm.blue') {
    if (pathname === '/links/distinct-dids') {
      return { data: { total: 0, linking_dids: [], cursor: undefined } }
    }
    if (pathname === '/links/all') {
      return { data: { links: {} } }
    }
    if (pathname === '/xrpc/blue.microcosm.links.getBacklinks') {
      return { data: { total: 0, records: [], cursor: undefined } }
    }
    return { data: null }
  }

  if (host === 'public.api.bsky.app') {
    if (pathname === '/xrpc/com.atproto.identity.resolveHandle') {
      return { data: { did: BLUESKY_EMBED_DID } }
    }
    if (pathname === '/xrpc/app.bsky.actor.getProfiles') {
      return {
        data: {
          profiles: searchParams.getAll('actors').map(handle => ({
            did: BLUESKY_EMBED_DID,
            handle,
            avatar: `https://cdn.bsky.app/img/avatar/plain/${BLUESKY_EMBED_DID}/mock-avatar`,
          })),
        },
      }
    }
    if (pathname === '/xrpc/app.bsky.feed.getPosts') {
      return {
        data: {
          posts: [
            {
              uri:
                searchParams.get('uris') ||
                `at://${BLUESKY_EMBED_DID}/app.bsky.feed.post/3md3cmrg56k2r`,
              author: {
                did: BLUESKY_EMBED_DID,
                handle: 'danielroe.dev',
                displayName: 'Daniel Roe',
                avatar: `https://cdn.bsky.app/img/avatar/plain/${BLUESKY_EMBED_DID}/mock-avatar@jpeg`,
              },
              record: {
                text: 'Mock Bluesky post for CSP coverage.',
                createdAt: '2026-03-03T12:00:00.000Z',
              },
              embed: {
                $type: 'app.bsky.embed.images#view',
                images: [
                  {
                    thumb: `https://cdn.bsky.app/img/feed_thumbnail/plain/${BLUESKY_EMBED_DID}/mock-image@jpeg`,
                    fullsize: `https://cdn.bsky.app/img/feed_fullsize/plain/${BLUESKY_EMBED_DID}/mock-image@jpeg`,
                    alt: 'Mock Bluesky image',
                    aspectRatio: { width: 1200, height: 630 },
                  },
                ],
              },
              likeCount: 42,
              replyCount: 7,
              repostCount: 3,
            },
          ],
        },
      }
    }
  }

  // UNGH (GitHub proxy) - return mock repo metadata
  if (host === 'ungh.cc') {
    const repoMatch = pathname.match(/^\/repos\/([^/]+)\/([^/]+)$/)
    if (repoMatch?.[1] && repoMatch?.[2]) {
      return {
        data: {
          repo: {
            description: `${repoMatch[1]}/${repoMatch[2]} - mock repo description`,
            stars: 1000,
            forks: 100,
            watchers: 50,
            defaultBranch: 'main',
          },
        },
      }
    }
    return { data: null }
  }

  // GitHub API - handled via fixtures, return null to use fixture system
  // Note: The actual fixture loading is handled in fetchFromFixtures via special case
  if (host === 'api.github.com') {
    // Return null here so it goes through fetchFromFixtures which handles the fixture loading
    return null
  }

  // npm API: downloads range → synthetic daily data for sparklines
  if (host === 'api.npmjs.org') {
    const rangeMatch = decodeURIComponent(pathname).match(/^\/downloads\/range\/([^/]+)\/(.+)$/)
    if (rangeMatch?.[1] && rangeMatch[2]) {
      const [startDate, endDate] = rangeMatch[1].split(':')
      const packageName = rangeMatch[2]
      if (!startDate || !endDate) return null
      // Simple hash seeded by package name for deterministic but varied curves
      let h = 0
      for (const c of packageName) h = ((h << 5) - h + c.charCodeAt(0)) | 0
      const s = Math.abs(h)

      const base = (s % 40_000) + 500
      // Trend: some packages grow, some shrink, some flat
      const trendSlope = (((s >> 4) % 200) - 100) / 100_000 // -0.001 .. +0.001 per day
      // Wave period varies per package (20-60 days)
      const wavePeriod = 20 + ((s >> 8) % 40)
      const waveAmp = 0.1 + ((s >> 12) % 30) / 100 // 0.10 .. 0.40
      // Weekend dip intensity
      const weekendDip = 0.3 + ((s >> 16) % 40) / 100 // 0.30 .. 0.70

      const downloads: { day: string; downloads: number }[] = []
      const start = new Date(startDate)
      const end = new Date(endDate)
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null

      const cursor = new Date(start)
      while (cursor.getTime() <= end.getTime()) {
        const day = cursor.toISOString().slice(0, 10)
        const i = downloads.length
        const trend = 1 + trendSlope * i
        const wave = Math.sin((i * 2 * Math.PI) / wavePeriod) * waveAmp
        const noise = Math.sin(i * 7 + s) * 0.05
        const dow = cursor.getUTCDay()
        const weekend = dow === 0 || dow === 6 ? 1 - weekendDip : 1
        downloads.push({
          day,
          downloads: Math.max(0, Math.round(base * trend * (1 + wave + noise) * weekend)),
        })
        cursor.setUTCDate(cursor.getUTCDate() + 1)
      }
      return { data: { downloads, start: startDate, end: endDate, package: packageName } }
    }

    // Registry-wide downloads point, used for the latest published day
    if (/^\/downloads\/point\/[^/]+$/.test(pathname)) {
      const yesterday = new Date()
      yesterday.setUTCDate(yesterday.getUTCDate() - 1)
      const day = yesterday.toISOString().slice(0, 10)
      return { data: { downloads: 0, start: day, end: day } }
    }
  }

  // esm.sh is handled specially via $fetch.raw override, not here
  // Return null to indicate no mock available at the cachedFetch level

  return null
}

/**
 * Process a single package query for fast-npm-meta.
 * Returns the metadata for a single package or null/error result.
 */
async function processSingleFastNpmMeta(
  packageQuery: string,
  storage: ReturnType<typeof useKV>,
  metadata: boolean,
): Promise<Record<string, unknown>> {
  let packageName = packageQuery
  let specifier = 'latest'

  if (packageName.startsWith('@')) {
    const atIndex = packageName.indexOf('@', 1)
    if (atIndex !== -1) {
      specifier = packageName.slice(atIndex + 1)
      packageName = packageName.slice(0, atIndex)
    }
  } else {
    const atIndex = packageName.indexOf('@')
    if (atIndex !== -1) {
      specifier = packageName.slice(atIndex + 1)
      packageName = packageName.slice(0, atIndex)
    }
  }

  // Special case: packages with "does-not-exist" in the name should 404
  if (packageName.includes('does-not-exist') || packageName.includes('nonexistent')) {
    return { error: 'not_found' }
  }

  const fixturePath = getFixturePath('packument', packageName)
  const packument = await storage.getItem<any>(fixturePath)

  if (!packument) {
    // For unknown packages without the special markers, try to return stub data
    // This is handled elsewhere - returning error here for fast-npm-meta
    return { error: 'not_found' }
  }

  let version: string | undefined
  if (specifier === 'latest' || !specifier) {
    version = packument['dist-tags']?.latest
  } else if (packument['dist-tags']?.[specifier]) {
    version = packument['dist-tags'][specifier]
  } else if (packument.versions?.[specifier]) {
    version = specifier
  } else {
    version = packument['dist-tags']?.latest
  }

  if (!version) {
    return { error: 'version_not_found' }
  }

  const result: Record<string, unknown> = {
    name: packageName,
    specifier,
    version,
    publishedAt: packument.time?.[version] || new Date().toISOString(),
    lastSynced: Date.now(),
  }

  // Include metadata if requested
  if (metadata) {
    const versionData = packument.versions?.[version]
    if (versionData?.deprecated) {
      result.deprecated = versionData.deprecated
    }
  }

  return result
}

/**
 * Process a single package for the /versions/ endpoint.
 * Returns PackageVersionsInfo shape: { name, distTags, versions, specifier, time, lastSynced }
 */
async function processSingleVersionsMeta(
  packageQuery: string,
  storage: ReturnType<typeof useKV>,
  metadata: boolean,
): Promise<Record<string, unknown>> {
  let packageName = packageQuery
  let specifier = '*'

  if (packageName.startsWith('@')) {
    const atIndex = packageName.indexOf('@', 1)
    if (atIndex !== -1) {
      specifier = packageName.slice(atIndex + 1)
      packageName = packageName.slice(0, atIndex)
    }
  } else {
    const atIndex = packageName.indexOf('@')
    if (atIndex !== -1) {
      specifier = packageName.slice(atIndex + 1)
      packageName = packageName.slice(0, atIndex)
    }
  }

  if (packageName.includes('does-not-exist') || packageName.includes('nonexistent')) {
    return { name: packageName, error: 'not_found' }
  }

  const fixturePath = getFixturePath('packument', packageName)
  const packument = await storage.getItem<any>(fixturePath)

  if (!packument) {
    return { name: packageName, error: 'not_found' }
  }

  const result: Record<string, unknown> = {
    name: packageName,
    specifier,
    distTags: packument['dist-tags'] || {},
    versions: Object.keys(packument.versions || {}),
    time: packument.time || {},
    lastSynced: Date.now(),
  }

  if (metadata) {
    const versionsMeta: Record<string, Record<string, unknown>> = {}
    for (const [ver, data] of Object.entries(packument.versions || {})) {
      const meta: Record<string, unknown> = { version: ver }
      const vData = data as Record<string, unknown>
      if (vData.deprecated) meta.deprecated = vData.deprecated
      if (packument.time?.[ver]) meta.time = packument.time[ver]
      versionsMeta[ver] = meta
    }
    result.versionsMeta = versionsMeta
  }

  return result
}

async function handleFastNpmMeta(
  url: string,
  storage: ReturnType<typeof useKV>,
): Promise<MockResult | null> {
  const urlObj = URL.parse(url)
  if (!urlObj) return null

  const { host, pathname, searchParams } = urlObj

  if (host !== 'npm.antfu.dev') return null

  const rawPath = decodeURIComponent(pathname.slice(1))
  if (!rawPath) return null

  const metadata = searchParams.get('metadata') === 'true'

  // Determine if this is a /versions/ request
  const isVersions = rawPath.startsWith('versions/')
  const pathPart = isVersions ? rawPath.slice('versions/'.length) : rawPath
  const processFn = isVersions
    ? (pkg: string) => processSingleVersionsMeta(pkg, storage, metadata)
    : (pkg: string) => processSingleFastNpmMeta(pkg, storage, metadata)

  // Handle batch requests (package1+package2+...)
  if (pathPart.includes('+')) {
    const packages = pathPart.split('+')
    const results = await Promise.all(packages.map(processFn))
    return { data: results }
  }

  // Handle single package request
  const result = await processFn(pathPart)
  if ('error' in result) {
    return { data: null }
  }
  return { data: result }
}

/**
 * Handle GitHub API requests using fixtures.
 */
async function handleGitHubApi(
  url: string,
  storage: ReturnType<typeof useKV>,
): Promise<MockResult | null> {
  const urlObj = URL.parse(url)
  if (!urlObj) return null

  const { host, pathname } = urlObj

  if (host !== 'api.github.com') return null

  // Contributors stats endpoint: /repos/{owner}/{repo}/stats/contributors
  const contributorsStatsMatch = pathname.match(/^\/repos\/([^/]+)\/([^/]+)\/stats\/contributors$/)
  if (contributorsStatsMatch) {
    const contributorsStats = await storage.getItem<unknown[]>(
      FIXTURE_PATHS.githubContributorsStats,
    )
    if (contributorsStats) {
      return { data: contributorsStats }
    }
    return { data: [] }
  }

  // Contributors endpoint: /repos/{owner}/{repo}/contributors
  const contributorsMatch = pathname.match(/^\/repos\/([^/]+)\/([^/]+)\/contributors$/)
  if (contributorsMatch) {
    const contributors = await storage.getItem<unknown[]>(FIXTURE_PATHS.githubContributors)
    if (contributors) {
      return { data: contributors }
    }
    // Return empty array if no fixture exists
    return { data: [] }
  }

  // Commits endpoint: /repos/{owner}/{repo}/commits
  const commitsMatch = pathname.match(/^\/repos\/([^/]+)\/([^/]+)\/commits$/)
  if (commitsMatch) {
    // Return a single-item array; fetchPageCount will use body.length when no Link header
    return { data: [{ sha: 'mock-commit' }] }
  }

  // Search endpoint: /search/issues, /search/commits, etc.
  const searchMatch = pathname.match(/^\/search\/(.+)$/)
  if (searchMatch) {
    return { data: { total_count: 0, incomplete_results: false, items: [] } }
  }

  // Other GitHub API endpoints can be added here as needed
  return null
}

async function handleNpmVersionDownloads(
  url: string,
  storage: ReturnType<typeof useKV>,
): Promise<MockResult | null> {
  const urlObj = URL.parse(url)
  if (urlObj?.host !== 'api.npmjs.org') return null

  const packageName = decodeURIComponent(urlObj.pathname).match(
    /^\/versions\/(.+)\/last-week$/,
  )?.[1]
  if (!packageName) return null

  const packument = await storage.getItem<{ versions: Record<string, unknown> }>(
    getFixturePath('packument', packageName),
  )
  if (!packument) return null

  const downloads = Object.fromEntries(
    Object.keys(packument.versions).map((version, index) => [version, 100_000 >> index]),
  )
  return { data: { package: packageName, downloads } }
}

async function handleUnghReleases(
  url: string,
  storage: ReturnType<typeof useKV>,
): Promise<MockResult | null> {
  const urlObj = URL.parse(url)
  if (urlObj?.host !== 'ungh.cc') return null

  const match = urlObj.pathname.match(/^\/repos\/([^/]+)\/([^/]+)\/releases(\/latest)?$/)
  if (!match) return null

  const fixture = await storage.getItem<{ releases: unknown[] }>(
    `${FIXTURE_PATHS.unghReleases}:${match[1]}:${match[2]}.json`,
  )
  if (!fixture) return null

  return { data: match[3] ? { release: fixture.releases[0] } : fixture }
}

interface FixtureMatchWithVersion extends FixtureMatch {
  version?: string // 'latest', a semver version, or undefined for full packument
}

function matchUrlToFixture(url: string): FixtureMatchWithVersion | null {
  const urlObj = URL.parse(url)
  if (!urlObj) return null

  const { host, pathname, searchParams } = urlObj

  // npm registry (registry.npmjs.org)
  if (host === 'registry.npmjs.org') {
    // Search endpoint
    if (pathname === '/-/v1/search') {
      const query = searchParams.get('text')
      if (query) {
        const maintainerMatch = query.match(/^maintainer:(.+)$/)
        if (maintainerMatch?.[1]) {
          return { type: 'user', name: maintainerMatch[1] }
        }
        return { type: 'search', name: query }
      }
      return { type: 'search', name: '' }
    }

    // Org packages
    const orgMatch = pathname.match(/^\/-\/org\/([^/]+)\/package$/)
    if (orgMatch?.[1]) {
      return { type: 'org', name: orgMatch[1] }
    }

    // Packument - handle both full packument and version manifest requests
    let packagePath = decodeURIComponent(pathname.slice(1))
    if (packagePath && !packagePath.startsWith('-/')) {
      let version: string | undefined

      if (packagePath.startsWith('@')) {
        const parts = packagePath.split('/')
        if (parts.length > 2) {
          // @scope/name/version or @scope/name/latest
          version = parts[2]
          packagePath = `${parts[0]}/${parts[1]}`
        }
        // else just @scope/name - full packument
      } else {
        const slashIndex = packagePath.indexOf('/')
        if (slashIndex !== -1) {
          // name/version or name/latest
          version = packagePath.slice(slashIndex + 1)
          packagePath = packagePath.slice(0, slashIndex)
        }
        // else just name - full packument
      }

      return { type: 'packument', name: packagePath, version }
    }
  }

  // npm API (api.npmjs.org)
  if (host === 'api.npmjs.org') {
    const downloadsMatch = pathname.match(/^\/downloads\/point\/[^/]+\/(.+)$/)
    if (downloadsMatch?.[1]) {
      return { type: 'downloads', name: decodeURIComponent(downloadsMatch[1]) }
    }
  }

  return null
}

/**
 * Log a message to stderr with clear formatting for unmocked requests.
 */
function logUnmockedRequest(type: string, detail: string, url: string): void {
  process.stderr.write(
    `\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `[test-fixtures] ${type}\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `${detail}\n` +
      `URL: ${url}\n` +
      `\n` +
      `To fix: Add a fixture file or update test/e2e/test-utils.ts\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`,
  )
}

async function handleJsdelivrDataApi(
  url: string,
  storage: ReturnType<typeof useKV>,
): Promise<MockResult | null> {
  const urlObj = URL.parse(url)
  if (!urlObj) return null

  if (urlObj.host !== 'data.jsdelivr.com') return null

  const packageMatch = decodeURIComponent(urlObj.pathname).match(/^\/v1\/packages\/npm\/(.+)$/)
  if (!packageMatch?.[1]) return null

  const parsed = parsePackageSpec(packageMatch[1])

  const fixture =
    (parsed.version &&
      (await storage.getItem<unknown>(
        getFixturePath('jsdelivr', `${parsed.name}@${parsed.version}`),
      ))) ||
    (await storage.getItem<unknown>(getFixturePath('jsdelivr', parsed.name)))
  if (fixture) {
    return { data: fixture }
  }

  // Fall back to generic stub (no declaration files)
  return {
    data: {
      type: 'npm',
      name: parsed.name,
      version: parsed.version || 'latest',
      files: [
        { name: 'package.json', hash: 'abc123', size: 1000 },
        { name: 'index.js', hash: 'def456', size: 500 },
        { name: 'README.md', hash: 'ghi789', size: 2000 },
      ],
    },
  }
}

/**
 * File contents are served from `test/fixtures/jsdelivr-cdn/<name>@<version>/<path>`.
 * A dist-tag or partial version resolves to the version of the jsDelivr data fixture,
 * and anything without a fixture is a 404 so tests can cover the missing-file path.
 */
async function handleJsdelivrCdnFile(
  url: string,
  storage: ReturnType<typeof useKV>,
): Promise<Response | null> {
  const urlObj = URL.parse(url)
  if (urlObj?.host !== 'cdn.jsdelivr.net') return null

  const specMatch = decodeURIComponent(urlObj.pathname).match(
    /^\/npm\/((?:@[^/]+\/)?[^/@]+)@([^/]+)\/(.+)$/,
  )
  if (!specMatch?.[1] || !specMatch[2] || !specMatch[3]) {
    return new Response(null, { status: 404 })
  }

  const [, name, requestedVersion, filePath] = specMatch

  const read = (version: string) =>
    storage
      .getItemRaw<string>(
        `${FIXTURE_PATHS.jsdelivrCdn}:${name}@${version}/${filePath}`.replace(/\//g, ':'),
      )
      .catch(() => null)

  let content = await read(requestedVersion)
  if (content === null && !isExactVersion(requestedVersion)) {
    const published = await storage
      .getItem<{ version?: string }>(getFixturePath('jsdelivr', name))
      .catch(() => null)
    if (published?.version) {
      content = await read(published.version)
    }
  }

  if (content === null) {
    if (VERBOSE) process.stdout.write(`[test-fixtures] jsDelivr CDN (missing): ${url}\n`)
    return new Response(null, { status: 404 })
  }

  if (VERBOSE) process.stdout.write(`[test-fixtures] jsDelivr CDN: ${url}\n`)
  return new Response(content, {
    status: 200,
    headers: { 'content-type': filePath.endsWith('.json') ? 'application/json' : 'text/plain' },
  })
}

async function fetchFromFixtures<T>(
  url: string,
  storage: ReturnType<typeof useKV>,
  requestBody?: unknown,
): Promise<CachedFetchResult<T>> {
  const npmVersionDownloadsResult = await handleNpmVersionDownloads(url, storage)
  if (npmVersionDownloadsResult) {
    if (VERBOSE) process.stdout.write(`[test-fixtures] npm version downloads: ${url}\n`)
    return { data: npmVersionDownloadsResult.data as T, isStale: false, cachedAt: Date.now() }
  }

  const unghReleasesResult = await handleUnghReleases(url, storage)
  if (unghReleasesResult) {
    if (VERBOSE) process.stdout.write(`[test-fixtures] UNGH releases: ${url}\n`)
    return { data: unghReleasesResult.data as T, isStale: false, cachedAt: Date.now() }
  }

  // Check for mock responses (OSV, Socket, JSR)
  const mockResult = getMockForUrl(url, requestBody)
  if (mockResult) {
    if (VERBOSE) process.stdout.write(`[test-fixtures] Mock: ${url}\n`)
    return { data: mockResult.data as T, isStale: false, cachedAt: Date.now() }
  }

  // Check for fast-npm-meta
  const fastNpmMetaResult = await handleFastNpmMeta(url, storage)
  if (fastNpmMetaResult) {
    if (VERBOSE) process.stdout.write(`[test-fixtures] Fast-npm-meta: ${url}\n`)
    return { data: fastNpmMetaResult.data as T, isStale: false, cachedAt: Date.now() }
  }

  const jsdelivrResult = await handleJsdelivrDataApi(url, storage)
  if (jsdelivrResult) {
    if (VERBOSE) process.stdout.write(`[test-fixtures] jsDelivr Data API: ${url}\n`)
    return { data: jsdelivrResult.data as T, isStale: false, cachedAt: Date.now() }
  }

  // Check for GitHub API
  const githubResult = await handleGitHubApi(url, storage)
  if (githubResult) {
    if (VERBOSE) process.stdout.write(`[test-fixtures] GitHub API: ${url}\n`)
    return { data: githubResult.data as T, isStale: false, cachedAt: Date.now() }
  }

  const match = matchUrlToFixture(url)

  if (!match) {
    logUnmockedRequest('NO FIXTURE PATTERN', 'URL does not match any known fixture pattern', url)
    throw createError({
      statusCode: 404,
      statusMessage: 'No test fixture available',
      message: `No fixture pattern matches URL: ${url}`,
    })
  }

  const fixturePath = getFixturePath(match.type, match.name)
  const rawData = await storage.getItem<any>(fixturePath)

  if (rawData === null) {
    // For user searches or search queries without fixtures, return empty results
    if (match.type === 'user' || match.type === 'search') {
      if (VERBOSE) process.stdout.write(`[test-fixtures] Empty ${match.type}: ${match.name}\n`)
      return {
        data: { objects: [], total: 0, time: new Date().toISOString() } as T,
        isStale: false,
        cachedAt: Date.now(),
      }
    }

    // For org packages without fixtures, return 404
    if (match.type === 'org') {
      throw createError({
        statusCode: 404,
        statusMessage: 'Org not found',
        message: `No fixture for org: ${match.name}`,
      })
    }

    // For packuments without fixtures, return a stub packument
    // This allows tests to work without needing fixtures for every dependency
    if (match.type === 'packument') {
      // Special case: packages with "does-not-exist" in the name should 404
      // This allows tests to verify 404 behavior for nonexistent packages
      if (match.name.includes('does-not-exist') || match.name.includes('nonexistent')) {
        throw createError({
          statusCode: 404,
          statusMessage: 'Package not found',
          message: `Package ${match.name} does not exist`,
        })
      }

      if (VERBOSE) process.stderr.write(`[test-fixtures] Stub packument: ${match.name}\n`)
      const stubVersion = '1.0.0'
      const stubPackument = {
        'name': match.name,
        'dist-tags': { latest: stubVersion },
        'versions': {
          [stubVersion]: {
            name: match.name,
            version: stubVersion,
            description: `Stub fixture for ${match.name}`,
            dependencies: {},
          },
        },
        'time': {
          created: new Date().toISOString(),
          modified: new Date().toISOString(),
          [stubVersion]: new Date().toISOString(),
        },
        'maintainers': [],
      }

      // If a specific version was requested, return just that version manifest
      if (match.version) {
        return {
          data: stubPackument.versions[stubVersion] as T,
          isStale: false,
          cachedAt: Date.now(),
        }
      }

      return {
        data: stubPackument as T,
        isStale: false,
        cachedAt: Date.now(),
      }
    }

    // For downloads without fixtures, return zero downloads
    if (match.type === 'downloads') {
      if (VERBOSE) process.stderr.write(`[test-fixtures] Stub downloads: ${match.name}\n`)
      return {
        data: {
          downloads: 0,
          start: '2025-01-01',
          end: '2025-01-31',
          package: match.name,
        } as T,
        isStale: false,
        cachedAt: Date.now(),
      }
    }

    // Log missing fixture for unknown types
    if (VERBOSE) {
      process.stderr.write(`[test-fixtures] Missing: ${fixturePath}\n`)
    }

    throw createError({
      statusCode: 404,
      statusMessage: 'Not found',
      message: `No fixture for ${match.type}: ${match.name}`,
    })
  }

  // Handle version-specific requests for packuments (e.g., /create-vite/latest)
  let data: T = rawData
  if (match.type === 'packument' && match.version) {
    const packument = rawData as any
    let resolvedVersion = match.version

    // Resolve 'latest' or dist-tags to actual version
    if (packument['dist-tags']?.[resolvedVersion]) {
      resolvedVersion = packument['dist-tags'][resolvedVersion]
    }

    // Return the version manifest instead of full packument
    const versionData = packument.versions?.[resolvedVersion]
    if (versionData) {
      data = versionData as T
      if (VERBOSE)
        process.stdout.write(
          `[test-fixtures] Served: ${match.type}/${match.name}@${resolvedVersion}\n`,
        )
    } else {
      if (VERBOSE)
        process.stderr.write(
          `[test-fixtures] Version not found: ${match.name}@${resolvedVersion}\n`,
        )
      throw createError({
        statusCode: 404,
        statusMessage: 'Version not found',
        message: `No version ${resolvedVersion} in fixture for ${match.name}`,
      })
    }
  } else {
    if (VERBOSE) process.stdout.write(`[test-fixtures] Served: ${match.type}/${match.name}\n`)
  }

  return { data, isStale: false, cachedAt: Date.now() }
}

/**
 * Handle native fetch for esm.sh URLs.
 */
async function handleEsmShFetch(
  urlStr: string,
  init: RequestInit | undefined,
  storage: ReturnType<typeof useKV>,
): Promise<Response> {
  const method = init?.method?.toUpperCase() || 'GET'
  const urlObj = new URL(urlStr)
  const pathname = urlObj.pathname.slice(1) // Remove leading /

  // HEAD request - return headers with x-typescript-types if fixture exists
  if (method === 'HEAD') {
    // Extract package@version from pathname
    let pkgVersion = pathname
    const slashIndex = pkgVersion.indexOf(
      '/',
      pkgVersion.includes('@') ? pkgVersion.lastIndexOf('@') + 1 : 0,
    )
    if (slashIndex !== -1) {
      pkgVersion = pkgVersion.slice(0, slashIndex)
    }

    const fixturePath = `${FIXTURE_PATHS.esmHeaders}:${pkgVersion.replace(/\//g, ':')}.json`
    const headerData = await storage.getItem<{ 'x-typescript-types': string }>(fixturePath)

    if (headerData) {
      if (VERBOSE) process.stdout.write(`[test-fixtures] fetch HEAD esm.sh: ${pkgVersion}\n`)
      return new Response(null, {
        status: 200,
        headers: {
          'x-typescript-types': headerData['x-typescript-types'],
          'content-type': 'application/javascript',
        },
      })
    }

    // No fixture - return 200 without x-typescript-types header (types not available)
    if (VERBOSE)
      process.stdout.write(`[test-fixtures] fetch HEAD esm.sh (no fixture): ${pkgVersion}\n`)
    return new Response(null, {
      status: 200,
      headers: { 'content-type': 'application/javascript' },
    })
  }

  // GET request - return .d.ts content if fixture exists
  if (method === 'GET' && pathname.endsWith('.d.ts')) {
    const fixturePath = `${FIXTURE_PATHS.esmTypes}:${pathname.replace(/\//g, ':')}`
    const content = await storage.getItem<string>(fixturePath)

    if (content) {
      if (VERBOSE) process.stdout.write(`[test-fixtures] fetch GET esm.sh: ${pathname}\n`)
      return new Response(content, {
        status: 200,
        headers: { 'content-type': 'application/typescript' },
      })
    }

    // Return a minimal stub .d.ts file instead of 404
    // This allows docs tests to work without real type definition fixtures
    if (VERBOSE)
      process.stdout.write(`[test-fixtures] fetch GET esm.sh (stub types): ${pathname}\n`)
    const stubTypes = `// Stub types for ${pathname}
export declare function stubFunction(): void;
export declare const stubConstant: string;
export type StubType = string | number;
export interface StubInterface {
  value: string;
}
`
    return new Response(stubTypes, {
      status: 200,
      headers: { 'content-type': 'application/typescript' },
    })
  }

  // Other esm.sh requests - return empty response
  return new Response(null, { status: 200 })
}

export default definePlugin(nitroApp => {
  const storage = useKV('fixtures')

  if (VERBOSE) {
    process.stdout.write('[test-fixtures] Test mode active (verbose logging enabled)\n')
  }

  const originalFetch = globalThis.fetch

  // Override native fetch for esm.sh requests and to inject test fixture responses
  globalThis.fetch = async (input: URL | RequestInfo, init?: RequestInit): Promise<Response> => {
    const urlStr =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url

    if (
      urlStr.startsWith('/') ||
      urlStr.startsWith('data:') ||
      urlStr.includes('woff') ||
      urlStr.includes('fonts')
    ) {
      return await originalFetch(input, init)
    }

    if (urlStr.startsWith('https://esm.sh/')) {
      return await handleEsmShFetch(urlStr, init, storage)
    }

    const jsdelivrCdnFile = await handleJsdelivrCdnFile(urlStr, storage)
    if (jsdelivrCdnFile) {
      return jsdelivrCdnFile
    }

    try {
      const res = await fetchFromFixtures(urlStr, storage, init?.body)
      if (res.data) {
        return new Response(JSON.stringify(res.data), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      })
    } catch (err: any) {
      // Convert createError exceptions to proper HTTP responses
      const statusCode = err?.statusCode || err?.status || 404
      const message = err?.message || 'Not Found'
      return new Response(JSON.stringify({ error: message }), {
        status: statusCode,
        headers: { 'content-type': 'application/json' },
      })
    }
  }

  const $fetch = createFetch({
    fetch: globalThis.fetch,
  })

  // Per-request: set up cachedFetch on the event context
  nitroApp.hooks.hook('request', event => {
    ;(event as H3Event).context.cachedFetch = async (url: string, options?: any) => {
      return {
        data: await $fetch(url, options),
        isStale: false,
        cachedAt: null,
      }
    }
  })
})
