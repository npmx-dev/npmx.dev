import type {
  DependencyDepth,
  PackageVulnerabilityInfo,
  SecuritySourceStatus,
  DependencyTreeResult,
  DeprecatedPackageInfo,
  DirectDependencyHealthResult,
  PackagesHealthResult,
} from '#shared/types/dependency-analysis'
import { defineCachedFunction } from 'nitro/cache'
import { mapWithConcurrency } from '#shared/utils/async'
import { CACHE_MAX_AGE_FIVE_MINUTES } from '#shared/utils/constants'
import { hasTransientSourceFailure } from '#shared/utils/security-sources'
import { resolveDependencyTree, resolveVersion } from './dependency-resolver'
import { queryOsvBatch, queryOsvDetails, type PackageQueryInfo } from './osv'

/** Maximum concurrent requests for fetching vulnerability details */
const OSV_DETAIL_CONCURRENCY = 25

/**
 * Analyze entire dependency tree for vulnerabilities and deprecated packages.
 * Uses OSV batch API for efficient vulnerability discovery, then fetches
 * full details only for packages with known vulnerabilities.
 */
export const analyzeDependencyTree = defineCachedFunction(
  async (name: string, version: string): Promise<DependencyTreeResult> => {
    // Resolve all packages in the tree with depth tracking
    const resolved = await resolveDependencyTree(name, version, { trackDepth: true })

    // Convert to array with query info
    const packages: PackageQueryInfo[] = Array.from(resolved.values(), pkg => ({
      name: pkg.name,
      version: pkg.version,
      depth: pkg.depth!,
      path: pkg.path || [],
    }))

    // Collect deprecated packages (no API call needed - already in packument data)
    const deprecatedPackages: DeprecatedPackageInfo[] = [...resolved.values()]
      .filter(pkg => pkg.deprecated)
      .map(pkg => ({
        name: pkg.name,
        version: pkg.version,
        depth: pkg.depth!,
        path: pkg.path || [],
        message: pkg.deprecated!,
      }))
      .sort((a, b) => {
        // Sort by depth (root → direct → transitive)
        const depthOrder: Record<DependencyDepth, number> = { root: 0, direct: 1, transitive: 2 }
        return depthOrder[a.depth] - depthOrder[b.depth]
      })

    // Step 1: Use batch API to find which packages have vulnerabilities
    // This is much faster than individual queries - a request per 1000 packages
    const { vulnerableIndices, failedPackages } = await queryOsvBatch(packages)
    const batchFailed = packages.length > 0 && failedPackages === packages.length

    let vulnerablePackages: PackageVulnerabilityInfo[] = []
    let failedQueries = failedPackages

    if (vulnerableIndices.length > 0) {
      // Step 2: Fetch full vulnerability details only for packages with vulns
      // This is typically a small fraction of total packages
      const detailResults = await mapWithConcurrency(
        vulnerableIndices,
        i => queryOsvDetails(packages[i]!),
        OSV_DETAIL_CONCURRENCY,
      )

      for (const { info, complete } of detailResults) {
        if (info && info.counts.total > 0) vulnerablePackages.push(info)
        // findings already fetched are still shown, but the package also counts
        // as failed: the UI's only incompleteness warning is driven by
        // failedQueries, and the partial status keeps the result cached briefly
        if (!complete) failedQueries++
      }
    }

    // Sort by depth (root → direct → transitive), then by severity
    const depthOrder: Record<DependencyDepth, number> = { root: 0, direct: 1, transitive: 2 }
    vulnerablePackages.sort((a, b) => {
      if (a.depth !== b.depth) return depthOrder[a.depth] - depthOrder[b.depth]
      if (a.counts.critical !== b.counts.critical) return b.counts.critical - a.counts.critical
      if (a.counts.high !== b.counts.high) return b.counts.high - a.counts.high
      if (a.counts.moderate !== b.counts.moderate) return b.counts.moderate - a.counts.moderate
      return b.counts.total - a.counts.total
    })

    // Aggregate total counts
    const totalCounts = { total: 0, critical: 0, high: 0, moderate: 0, low: 0 }
    for (const pkg of vulnerablePackages) {
      totalCounts.total += pkg.counts.total
      totalCounts.critical += pkg.counts.critical
      totalCounts.high += pkg.counts.high
      totalCounts.moderate += pkg.counts.moderate
      totalCounts.low += pkg.counts.low
    }

    // Log if batch query failed entirely
    if (batchFailed) {
      // oxlint-disable-next-line no-console -- critical error logging
      console.error(
        `[dep-analysis] Critical: OSV batch query failed for ${name}@${version} (${packages.length} packages)`,
      )
    }

    const osvStatus: SecuritySourceStatus = batchFailed
      ? 'failed'
      : failedQueries > 0
        ? 'partial'
        : 'ok'

    return {
      package: name,
      version,
      vulnerablePackages,
      deprecatedPackages,
      totalPackages: packages.length,
      failedQueries,
      totalCounts,
      packages: Array.from(resolved.values(), pkg => ({
        name: pkg.name,
        version: pkg.version,
        size: pkg.size,
        dependencies: pkg.dependencies || [],
      })),
      sourceStatus: { osv: osvStatus },
    }
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'dependency-analysis',
    getKey: (name: string, version: string) => `v5:${name}@${version}`,
    // Results degraded by a transient source failure (e.g. an OSV outage)
    // are only served from cache briefly, so a blip doesn't strip findings
    // from the cache for a whole hour after recovery
    validate: entry => {
      // a custom validate replaces nitro's default entry.value !== undefined guard
      const result = entry.value
      // Empty when the root could not be resolved, e.g. a stale packument without a new version
      if (!result?.totalPackages) return false
      if (!hasTransientSourceFailure(result.sourceStatus)) return true
      return Date.now() - (entry.mtime ?? 0) < CACHE_MAX_AGE_FIVE_MINUTES * 1000
    },
  },
)

const DIRECT_DEPS_RESOLVE_CONCURRENCY = 20

export async function analyzePackages(
  packages: { name: string; version: string }[],
): Promise<PackagesHealthResult> {
  const queries = packages.map(({ name, version }): PackageQueryInfo => ({
    name,
    version,
    depth: 'transitive',
    path: [],
  }))

  const [manifests, { vulnerableIndices, failedPackages }] = await Promise.all([
    mapWithConcurrency(
      packages,
      async ({ name, version }) => {
        try {
          return (await fetchNpmPackageAbbreviated(name)).versions[version] || null
        } catch {
          return null
        }
      },
      DIRECT_DEPS_RESOLVE_CONCURRENCY,
    ),
    queryOsvBatch(queries),
  ])

  const details = await mapWithConcurrency(
    vulnerableIndices,
    index => queryOsvDetails(queries[index]!),
    OSV_DETAIL_CONCURRENCY,
  )
  const vulnerabilities = new Map(
    details.map(({ info }, i) => [vulnerableIndices[i], info?.vulnerabilities]),
  )

  return {
    packages: packages.map(({ name, version }, index) => ({
      name,
      version,
      size: manifests[index]?.dist?.unpackedSize || 0,
      deprecated: manifests[index]?.deprecated || null,
      vulnerabilities: vulnerabilities.get(index) || [],
    })),
    failedQueries: failedPackages + details.filter(({ complete }) => !complete).length,
  }
}

export async function analyzeDirectDependencyHealth(
  dependencies: Record<string, string>,
): Promise<DirectDependencyHealthResult> {
  const entries = Object.entries(dependencies)
  const resolved = await mapWithConcurrency(
    entries,
    async ([name, range]) => {
      try {
        const packument = await fetchNpmPackageAbbreviated(name)
        const versions = Object.keys(packument.versions)
        const version = packument['dist-tags']?.[range] ?? resolveVersion(range, versions)
        if (!version) return null

        const versionData = packument.versions[version]
        if (!versionData) return null

        return {
          name,
          version,
          deprecated: versionData?.deprecated,
        }
      } catch {
        return null
      }
    },
    DIRECT_DEPS_RESOLVE_CONCURRENCY,
  )

  const packages: PackageQueryInfo[] = []
  const deprecated: DirectDependencyHealthResult['deprecated'] = {}

  for (const pkg of resolved) {
    if (!pkg) continue
    packages.push({
      name: pkg.name,
      version: pkg.version,
      depth: 'direct',
      path: [],
    })
    if (pkg.deprecated) {
      deprecated[pkg.name] = {
        name: pkg.name,
        version: pkg.version,
        message: pkg.deprecated,
      }
    }
  }

  const vulnerable: DirectDependencyHealthResult['vulnerable'] = {}

  if (packages.length === 0) {
    return { vulnerable, deprecated }
  }

  const { vulnerableIndices } = await queryOsvBatch(packages)
  if (vulnerableIndices.length === 0) {
    return { vulnerable, deprecated }
  }

  const detailResults = await mapWithConcurrency(
    vulnerableIndices,
    i => queryOsvDetails(packages[i]!),
    OSV_DETAIL_CONCURRENCY,
  )

  // findings from incomplete detail queries are kept: a partial warning is
  // more useful than none, and this result carries no completeness status
  for (const { info } of detailResults) {
    if (!info?.counts.total) continue
    vulnerable[info.name] = {
      name: info.name,
      version: info.version,
      counts: info.counts,
    }
  }

  return { vulnerable, deprecated }
}
