import type {
  OsvQueryResponse,
  OsvBatchResponse,
  OsvVulnerability,
  OsvSeverityLevel,
  VulnerabilitySummary,
  DependencyDepth,
  PackageVulnerabilityInfo,
  OsvAffected,
  OsvRange,
} from '#shared/types/dependency-analysis'
import { $fetch } from 'ofetch'
import {
  compare,
  isGreaterThanOrEqual,
  isLessThan,
  isLessThanOrEqual,
  isValidRange,
  satisfies,
} from 'verkit'
import { mapWithConcurrency } from '#shared/utils/async'

const OSV_QUERY_API = 'https://api.osv.dev/v1/query'
const OSV_QUERY_BATCH_API = 'https://api.osv.dev/v1/querybatch'

// a stalled OSV connection would otherwise hang the whole security scan until
// the platform request limit fires; degrade to the failed-source path instead.
// Passed as an abort signal rather than ofetch's `timeout` option, which is
// cleared once response headers arrive and so would not cover a stalled body.
const OSV_FETCH_TIMEOUT_MS = 10_000

/** OSV rejects querybatch requests with more than 1000 queries */
const OSV_BATCH_MAX_QUERIES = 1000

/** Maximum concurrent querybatch requests */
const OSV_BATCH_CONCURRENCY = 3

/** Bound on paginated querybatch requests per chunk */
const OSV_BATCH_MAX_PAGES = 5

/** Bound on paginated query requests for a single package's details */
const OSV_DETAIL_MAX_PAGES = 5

/** Package info needed for OSV queries */
export interface PackageQueryInfo {
  name: string
  version: string
  depth: DependencyDepth
  path: string[]
}

/**
 * Query a single OSV batch chunk, following per-query pagination tokens.
 * Returns indices within the chunk that have vulnerabilities, plus the number of
 * queries left without a result because a request failed or the page cap was hit.
 * @see https://google.github.io/osv.dev/post-v1-querybatch/
 */
async function queryOsvBatchChunk(
  packages: PackageQueryInfo[],
): Promise<{ vulnerableIndices: number[]; failedQueries: number }> {
  const vulnerableIndices = new Set<number>()
  let pending: Array<{ index: number; pageToken?: string }> = packages.map((_, index) => ({
    index,
  }))
  // A query that already found a vulnerability is complete for discovery
  // purposes (its full findings come from the paginated detail query), so only
  // queries with no result yet count as unanswered
  const countUnanswered = () => pending.filter(({ index }) => !vulnerableIndices.has(index)).length

  try {
    for (let page = 0; pending.length > 0; page++) {
      if (page >= OSV_BATCH_MAX_PAGES) {
        // oxlint-disable-next-line no-console -- warn about paginated results
        console.warn(
          `[dep-analysis] OSV batch results still paginated after ${OSV_BATCH_MAX_PAGES} pages ` +
            `for ${pending.length} queries - some vulnerabilities may be missing`,
        )
        break
      }

      const response = await $fetch<OsvBatchResponse>(OSV_QUERY_BATCH_API, {
        method: 'POST',
        signal: AbortSignal.timeout(OSV_FETCH_TIMEOUT_MS),
        body: {
          queries: pending.map(({ index, pageToken }) => {
            const pkg = packages[index]!
            return {
              package: { name: pkg.name, ecosystem: 'npm' },
              version: pkg.version,
              ...(pageToken ? { page_token: pageToken } : {}),
            }
          }),
        },
      })

      const next: typeof pending = []
      for (const [queryIndex, entry] of pending.entries()) {
        const result = response.results[queryIndex]
        if (result?.vulns && result.vulns.length > 0) {
          vulnerableIndices.add(entry.index)
        }
        if (result?.next_page_token) {
          next.push({ index: entry.index, pageToken: result.next_page_token })
        }
      }
      pending = next
    }

    // empty after normal completion; non-empty only when the page cap was hit
    return {
      vulnerableIndices: [...vulnerableIndices].sort((a, b) => a - b),
      failedQueries: countUnanswered(),
    }
  } catch (error) {
    // oxlint-disable-next-line no-console -- log OSV API failures for debugging
    console.warn(`[dep-analysis] OSV batch query failed:`, error)
    return {
      vulnerableIndices: [...vulnerableIndices].sort((a, b) => a - b),
      failedQueries: countUnanswered(),
    }
  }
}

/**
 * Query OSV batch API to find which packages have vulnerabilities.
 * Returns indices of packages that have vulnerabilities (for follow-up detailed queries),
 * plus the number of packages whose batch query failed.
 */
export async function queryOsvBatch(
  packages: PackageQueryInfo[],
): Promise<{ vulnerableIndices: number[]; failedPackages: number }> {
  if (packages.length === 0) return { vulnerableIndices: [], failedPackages: 0 }

  const chunks: PackageQueryInfo[][] = []
  for (let offset = 0; offset < packages.length; offset += OSV_BATCH_MAX_QUERIES) {
    chunks.push(packages.slice(offset, offset + OSV_BATCH_MAX_QUERIES))
  }

  const chunkResults = await mapWithConcurrency(chunks, queryOsvBatchChunk, OSV_BATCH_CONCURRENCY)

  const vulnerableIndices: number[] = []
  let failedPackages = 0

  for (const [chunkIndex, result] of chunkResults.entries()) {
    failedPackages += result.failedQueries
    const offset = chunkIndex * OSV_BATCH_MAX_QUERIES
    vulnerableIndices.push(...result.vulnerableIndices.map(index => offset + index))
  }

  return { vulnerableIndices, failedPackages }
}

/** Findings fetched from OSV for a package version, and whether that was all of them */
interface OsvVulnPages {
  vulns: OsvVulnerability[]
  /** False when a request failed or results were still paginated at the cap */
  complete: boolean
}

/**
 * Fetch every page of OSV's findings for a single package version. Never
 * throws: a failed or truncated fetch keeps the findings already received
 * and reports itself incomplete, so callers can show what is known while
 * still treating the result as unfinished.
 */
async function fetchOsvVulnPages(name: string, version: string): Promise<OsvVulnPages> {
  const vulns: OsvVulnerability[] = []
  let pageToken: string | undefined
  try {
    for (let page = 0; page < OSV_DETAIL_MAX_PAGES; page++) {
      const response = await $fetch<OsvQueryResponse>(OSV_QUERY_API, {
        method: 'POST',
        signal: AbortSignal.timeout(OSV_FETCH_TIMEOUT_MS),
        parseResponse: JSON.parse,
        body: {
          package: { name, ecosystem: 'npm' },
          version,
          ...(pageToken ? { page_token: pageToken } : {}),
        },
      })

      vulns.push(...(response.vulns ?? []))
      pageToken = response.next_page_token
      if (!pageToken) return { vulns, complete: true }
    }
    // oxlint-disable-next-line no-console -- warn about paginated results
    console.warn(
      `[osv] results for ${name}@${version} still paginated after ${OSV_DETAIL_MAX_PAGES} pages`,
    )
  } catch (error) {
    // oxlint-disable-next-line no-console -- log OSV API failures for debugging
    console.warn(`[osv] query failed for ${name}@${version}:`, error)
  }
  return { vulns, complete: false }
}

/** A package's OSV details, and whether every page of its findings was fetched */
export interface OsvDetailsResult {
  /** The summarized findings, or null when there are none usable (none fetched, or summarizing them failed) */
  info: PackageVulnerabilityInfo | null
  complete: boolean
}

/**
 * Query OSV for full vulnerability details for a single package, following
 * pagination tokens. Only called for packages known to have vulnerabilities.
 */
export async function queryOsvDetails(pkg: PackageQueryInfo): Promise<OsvDetailsResult> {
  const { vulns: allVulns, complete } = await fetchOsvVulnPages(pkg.name, pkg.version)
  // the batch query already reported findings for this package, so an empty
  // list means its details are missing, not that it has none
  if (!allVulns.length) return { info: null, complete: false }

  try {
    const vulns = allVulns.filter(
      vuln => !isExcludedByLastKnownAffectedRange(vuln, pkg.name, pkg.version),
    )

    const counts = { total: vulns.length, critical: 0, high: 0, moderate: 0, low: 0 }
    const vulnerabilities: VulnerabilitySummary[] = []

    const severityOrder: Record<OsvSeverityLevel, number> = {
      critical: 0,
      high: 1,
      moderate: 2,
      low: 3,
      unknown: 4,
    }

    const sortedVulns = [...vulns].sort(
      (a, b) => severityOrder[getSeverityLevel(a)] - severityOrder[getSeverityLevel(b)],
    )

    for (const vuln of sortedVulns) {
      const severity = getSeverityLevel(vuln)
      if (severity === 'critical') counts.critical++
      else if (severity === 'high') counts.high++
      else if (severity === 'moderate') counts.moderate++
      else if (severity === 'low') counts.low++

      vulnerabilities.push({
        id: vuln.id,
        summary: vuln.summary || 'No description available',
        severity,
        aliases: vuln.aliases || [],
        url: getVulnerabilityUrl(vuln),
        fixedIn: getFixedVersion(vuln.affected, pkg.name, pkg.version),
        sources: ['osv'],
      })
    }

    return {
      info: {
        name: pkg.name,
        version: pkg.version,
        depth: pkg.depth,
        path: pkg.path,
        vulnerabilities,
        counts,
      },
      complete,
    }
  } catch (error) {
    // e.g. a malformed advisory breaking the fixed-version lookup; network
    // failures are already handled (and logged) by fetchOsvVulnPages
    // oxlint-disable-next-line no-console -- log summarization failures for debugging
    console.warn(
      `[dep-analysis] could not summarize OSV findings for ${pkg.name}@${pkg.version}:`,
      error,
    )
    return { info: null, complete: false }
  }
}

/**
 * Fetch the number of known vulnerabilities for a single package version.
 * Returns `null` (not 0) when the OSV query fails or is incomplete, so callers
 * can distinguish "no known vulnerabilities" from "could not check".
 */
export async function fetchOsvVulnerabilityCount(
  name: string,
  version: string,
): Promise<number | null> {
  const { vulns, complete } = await fetchOsvVulnPages(name, version)
  // a partial count would be shown (and cached) as the real one
  if (!complete) return null
  try {
    return vulns.filter(vuln => !isExcludedByLastKnownAffectedRange(vuln, name, version)).length
  } catch (error) {
    // e.g. a malformed advisory triggering a failed filtering lookup
    // oxlint-disable-next-line no-console -- log filtering failures for debugging
    console.warn(`[dep-analysis] could not filter OSV findings for ${name}@${version}:`, error)
    return null
  }
}

function getVulnerabilityUrl(vuln: OsvVulnerability): string {
  if (vuln.id.startsWith('GHSA-')) {
    return `https://github.com/advisories/${vuln.id}`
  }
  const cveAlias = vuln.aliases?.find(a => a.startsWith('CVE-'))
  if (cveAlias) {
    return `https://nvd.nist.gov/vuln/detail/${cveAlias}`
  }
  return `https://osv.dev/vulnerability/${vuln.id}`
}

/**
 * OSV SEMVER events sometimes carry shorthand versions (e.g. introduced
 * "13.0" or "0"); pad the missing parts so semver comparisons don't reject
 * the whole interval.
 */
function coerceSemver(version: string): string {
  const parts = version.split('.')
  while (parts.length < 3) parts.push('0')
  return parts.join('.')
}

/**
 * Extract the fixed version for a specific package version from vulnerability data.
 * Finds all intervals that contain the current version and returns the closest fix,
 * preferring a nearby backport over a distant major-version bump.
 * @see https://ossf.github.io/osv-schema/#affectedrangesevents-fields
 */
function getFixedVersion(
  affected: OsvAffected[] | undefined,
  packageName: string,
  currentVersion: string,
): string | undefined {
  if (!affected) return undefined

  // Find all affected entries for this specific package
  const packageAffectedEntries = affected.filter(
    a => a.package.ecosystem === 'npm' && a.package.name === packageName,
  )

  // Collect all matching fixed versions across all ranges
  const matchingFixedVersions: string[] = []

  for (const entry of packageAffectedEntries) {
    if (!entry.ranges) continue

    for (const range of entry.ranges) {
      // Only handle SEMVER ranges (most common for npm)
      if (range.type !== 'SEMVER') continue

      const intervals = parseRangeIntervals(range)
      for (const interval of intervals) {
        const introVersion = coerceSemver(interval.introduced)
        const fixedVersion = interval.fixed ? coerceSemver(interval.fixed) : undefined
        try {
          const afterIntro = isGreaterThanOrEqual(currentVersion, introVersion)
          const beforeFixed = !fixedVersion || isLessThan(currentVersion, fixedVersion)
          if (afterIntro && beforeFixed && fixedVersion) {
            matchingFixedVersions.push(fixedVersion)
          }
        } catch {
          continue
        }
      }
    }
  }

  if (matchingFixedVersions.length === 0) return undefined
  if (matchingFixedVersions.length === 1) return matchingFixedVersions[0]

  // Return the lowest (closest) fixed version — the smallest bump from the current version
  return matchingFixedVersions.sort(compare)[0]
}

function getSeverityLevel(vuln: OsvVulnerability): OsvSeverityLevel {
  const dbSeverity = vuln.database_specific?.severity?.toLowerCase()
  if (dbSeverity) {
    if (dbSeverity === 'critical') return 'critical'
    if (dbSeverity === 'high') return 'high'
    if (dbSeverity === 'moderate' || dbSeverity === 'medium') return 'moderate'
    if (dbSeverity === 'low') return 'low'
  }

  const severityEntry = vuln.severity?.[0]
  if (severityEntry?.score) {
    const match = severityEntry.score.match(/(?:^|[/:])(\d+(?:\.\d+)?)$/)
    if (match?.[1]) {
      const score = parseFloat(match[1])
      if (score >= 9.0) return 'critical'
      if (score >= 7.0) return 'high'
      if (score >= 4.0) return 'moderate'
      if (score > 0) return 'low'
    }
  }

  return 'unknown'
}

interface OsvInterval {
  introduced: string
  fixed?: string
  lastAffected?: string
}

/**
 * Parse OSV range events into introduced/fixed pairs.
 * OSV events form a timeline: [introduced, fixed, introduced, fixed, ...]
 * A single range can have multiple introduced/fixed pairs representing
 * periods where the vulnerability was active, was fixed, and was reintroduced.
 * @see https://ossf.github.io/osv-schema/#affectedrangesevents-fields
 */
function parseRangeIntervals(range: OsvRange): OsvInterval[] {
  const intervals: OsvInterval[] = []
  let currentIntroduced: string | undefined

  for (const event of range.events) {
    if (event.introduced !== undefined) {
      // Start a new interval (close previous open one if any)
      if (currentIntroduced !== undefined) {
        intervals.push({ introduced: currentIntroduced })
      }
      currentIntroduced = event.introduced
    } else if (event.fixed !== undefined && currentIntroduced !== undefined) {
      intervals.push({ introduced: currentIntroduced, fixed: event.fixed })
      currentIntroduced = undefined
    } else if (event.last_affected !== undefined && currentIntroduced !== undefined) {
      intervals.push({ introduced: currentIntroduced, lastAffected: event.last_affected })
      currentIntroduced = undefined
    }
  }

  // Handle trailing introduced with no fixed (still vulnerable)
  if (currentIntroduced !== undefined) {
    intervals.push({ introduced: currentIntroduced })
  }

  return intervals
}

function isInInterval(version: string, interval: OsvInterval): boolean {
  const introduced = interval.introduced === '0' ? '0.0.0' : interval.introduced
  if (!isGreaterThanOrEqual(version, introduced)) return false
  if (interval.fixed) return isLessThan(version, interval.fixed)
  if (interval.lastAffected) return isLessThanOrEqual(version, interval.lastAffected)
  return true
}

/**
 * Whether OSV matched `version` only through open-ended intervals whose
 * `database_specific.last_known_affected_version_range` excludes it.
 * GitHub advisories store the upper bound of unpatched ranges there.
 * @see https://github.com/github/advisory-database/issues/470#issuecomment-1998604377
 */
export function isExcludedByLastKnownAffectedRange(
  vuln: OsvVulnerability,
  packageName: string,
  version: string,
): boolean {
  let excluded = false

  for (const entry of vuln.affected ?? []) {
    if (entry.package.ecosystem !== 'npm' || entry.package.name !== packageName) continue
    if (entry.versions?.includes(version)) return false

    const upperBound = entry.database_specific?.last_known_affected_version_range

    for (const range of entry.ranges ?? []) {
      if (range.type !== 'SEMVER' && range.type !== 'ECOSYSTEM') continue

      for (const interval of parseRangeIntervals(range)) {
        try {
          if (!isInInterval(version, interval)) continue
          if (interval.fixed || interval.lastAffected) return false
          if (!upperBound || !isValidRange(upperBound)) return false
          if (satisfies(version, upperBound, { includePrerelease: true })) return false
          excluded = true
        } catch {
          return false
        }
      }
    }
  }

  return excluded
}
