import type {
  DependencyDepth,
  OsvSeverityLevel,
  PackageSupplyChainInfo,
  PackageVulnerabilityInfo,
  SecuritySourceStatus,
  VulnerabilitySummary,
  VulnerabilityTreeResult,
  DeprecatedPackageInfo,
  DirectDependencyHealthResult,
} from '#shared/types/dependency-analysis'
import { defineCachedFunction } from 'nitro/cache'
import { mapWithConcurrency } from '#shared/utils/async'
import { CACHE_MAX_AGE_FIVE_MINUTES } from '#shared/utils/constants'
import { countBySeverity, hasTransientSourceFailure } from '#shared/utils/security-sources'
import { resolveDependencyTree, resolveVersion } from './dependency-resolver'
import { queryOsvBatch, queryOsvDetails, type PackageQueryInfo } from './osv'
import {
  querySocketForTree,
  strongerReachability,
  type SocketTreeScan,
  type SocketVulnerabilityFinding,
} from './socket'

/** Maximum concurrent requests for fetching vulnerability details */
const OSV_DETAIL_CONCURRENCY = 25

const DEPTH_ORDER: Record<DependencyDepth, number> = { root: 0, direct: 1, transitive: 2 }

const SEVERITY_ORDER: Record<OsvSeverityLevel, number> = {
  critical: 0,
  high: 1,
  moderate: 2,
  low: 3,
  unknown: 4,
}

/**
 * Scan the tree via OSV: batch discovery, then detail queries for packages
 * with known vulnerabilities.
 */
async function runOsvScan(packages: PackageQueryInfo[]): Promise<{
  vulnerablePackages: PackageVulnerabilityInfo[]
  failedQueries: number
  status: SecuritySourceStatus
}> {
  // Step 1: Use batch API to find which packages have vulnerabilities
  // This is much faster than individual queries - a request per 1000 packages
  const { vulnerableIndices, failedPackages } = await queryOsvBatch(packages)

  const vulnerablePackages: PackageVulnerabilityInfo[] = []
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

  // 'failed' whenever no package yielded usable results, not only when the
  // batch query failed: if every flagged package's details are missing too,
  // the result is just as empty and must not read as a clean scan. Packages
  // whose details stopped early also count as failed queries, but their
  // findings are shown, so any finding makes the scan partial instead.
  // Clean answers are usable results too, so a partial scan may have no
  // findings at all; the UI flags that incompleteness via failedQueries
  const status: SecuritySourceStatus =
    packages.length > 0 && failedQueries >= packages.length && vulnerablePackages.length === 0
      ? 'failed'
      : failedQueries > 0
        ? 'partial'
        : 'ok'

  return { vulnerablePackages, failedQueries, status }
}

/**
 * Entries whose GHSA identity a source declared while merging (a non-GHSA
 * record that a GHSA-naming finding merged into). Kept beside the results
 * rather than on them because it is merge-time evidence, not display data.
 */
type GhsaBindings = Map<VulnerabilitySummary, string>

/**
 * The GHSA an entry is known to be: its own id, or the one a source bound to
 * it. OSV aliases never establish this, since an expanded alias group can
 * list several distinct GHSAs on one record.
 */
function ghsaIdentity(vuln: VulnerabilitySummary, bindings: GhsaBindings): string | undefined {
  return vuln.id.startsWith('GHSA-') ? vuln.id : bindings.get(vuln)
}

/**
 * Locate the existing entry a Socket finding refers to.
 *
 * Evidence comes in two strengths. Explicit: ids a source declared itself -
 * an entry's primary id, the GHSA bound to it by an earlier merge, and the
 * CVE a source paired with that GHSA (cveId). Inferred: OSV's aliases, which
 * are expanded to the whole transitive alias group and so can join distinct
 * advisories, even cross-listing each other's GHSA and CVE ids. Each step
 * scans ALL entries before falling back to weaker evidence, and an alias
 * match never overrides explicit evidence: a finding that names one GHSA
 * never merges into an entry whose GHSA identity is a different one. A
 * shared CVE is the weakest evidence of all, so it also never outweighs a
 * GHSA alias: aliases cannot establish an entry's identity, but a GHSA alias
 * pointing elsewhere rules out a CVE match.
 */
function findMatchingVulnerability(
  vulnerabilities: VulnerabilitySummary[],
  finding: SocketVulnerabilityFinding,
  bindings: GhsaBindings,
): VulnerabilitySummary | undefined {
  // identical ids (including synthetic SOCKET-* ids) refer to the same entry
  const exact = vulnerabilities.find(vuln => vuln.id === finding.id)
  if (exact) return exact

  const compatible = (vuln: VulnerabilitySummary) => {
    const ghsa = ghsaIdentity(vuln, bindings)
    return !finding.ghsaId || !ghsa || ghsa === finding.ghsaId
  }

  if (finding.ghsaId) {
    const ghsaId = finding.ghsaId
    const byGhsa = vulnerabilities.find(vuln => ghsaIdentity(vuln, bindings) === ghsaId)
    if (byGhsa) return byGhsa
    const byGhsaAlias = vulnerabilities.find(
      vuln => vuln.aliases.includes(ghsaId) && compatible(vuln),
    )
    if (byGhsaAlias) return byGhsaAlias
  }

  if (!finding.cveId) return undefined
  const cveId = finding.cveId
  // the GHSA steps above already took any entry aliasing the finding's GHSA,
  // so a GHSA alias left on an unbound record ties it to a different advisory
  const cveCompatible = (vuln: VulnerabilitySummary) =>
    compatible(vuln) &&
    (!finding.ghsaId ||
      ghsaIdentity(vuln, bindings) === finding.ghsaId ||
      !vuln.aliases.some(alias => alias.startsWith('GHSA-')))
  return (
    vulnerabilities.find(vuln => vuln.cveId === cveId && cveCompatible(vuln)) ??
    vulnerabilities.find(
      vuln => (vuln.id === cveId || vuln.aliases.includes(cveId)) && cveCompatible(vuln),
    )
  )
}

function compareIds(a: string | undefined, b: string | undefined): number {
  if (a === b) return 0
  if (a === undefined) return 1
  if (b === undefined) return -1
  return a < b ? -1 : 1
}

// a total order over every field the merge keeps from the first finding, so
// duplicate alerts for one advisory yield the same entry in any input order;
// the most severe duplicate goes first because a new entry takes its severity
function compareFindings(a: SocketVulnerabilityFinding, b: SocketVulnerabilityFinding): number {
  return (
    compareIds(a.ghsaId, b.ghsaId) ||
    compareIds(a.cveId, b.cveId) ||
    compareIds(a.id, b.id) ||
    SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
    compareIds(a.summary, b.summary) ||
    compareIds(a.url, b.url) ||
    compareIds(a.fixedIn, b.fixedIn)
  )
}

/**
 * Merge Socket vulnerability findings into the OSV results. Findings for the
 * same advisory (matched by GHSA/CVE id or alias) are merged into a single
 * entry tagged with both sources; Socket-only findings become new entries.
 */
function mergeSocketFindings(
  vulnerablePackages: PackageVulnerabilityInfo[],
  packagesByKey: Map<string, PackageQueryInfo>,
  socketVulnerabilities: Map<string, SocketVulnerabilityFinding[]>,
  bindings: GhsaBindings,
): PackageVulnerabilityInfo[] {
  const byKey = new Map(vulnerablePackages.map(pkg => [`${pkg.name}@${pkg.version}`, pkg]))

  for (const [key, findings] of socketVulnerabilities) {
    const treePackage = packagesByKey.get(key)
    // Socket may return artifacts we did not ask about (e.g. resolution
    // differences); ignore anything outside the resolved tree
    if (!treePackage) continue

    let entry = byKey.get(key)
    if (!entry) {
      entry = {
        name: treePackage.name,
        version: treePackage.version,
        depth: treePackage.depth,
        path: treePackage.path,
        vulnerabilities: [],
        counts: { total: 0, critical: 0, high: 0, moderate: 0, low: 0 },
      }
      byKey.set(key, entry)
    }

    // findings naming a GHSA go first: they link GHSA and CVE ids, so a
    // CVE-only finding for the same advisory can then match instead of
    // becoming a duplicate entry just because Socket listed it earlier. The
    // rest of the order is canonical rather than Socket's, because an earlier
    // finding binds a record whose aliases are ambiguous between advisories,
    // and the result must not depend on the order Socket happened to list them
    const ordered = [...findings].sort(compareFindings)
    for (const finding of ordered) {
      const existing = findMatchingVulnerability(entry.vulnerabilities, finding, bindings)
      if (existing) {
        if (!existing.sources.includes('socket')) existing.sources.push('socket')
        if (finding.reachability) {
          // multiple Socket alerts can reference the same advisory - keep
          // the strongest (most alarming) reachability verdict
          existing.reachability = strongerReachability(existing.reachability, finding.reachability)
        }
        existing.fixedIn ??= finding.fixedIn
        // only a finding that names the advisory declares its CVE pairing; a
        // CVE-only finding matched through OSV aliases chose this entry by
        // array order, which is no evidence against siblings sharing the CVE
        if (finding.ghsaId || existing.id === finding.cveId) {
          existing.cveId ??= finding.cveId
        }
        if (finding.ghsaId && !existing.id.startsWith('GHSA-')) {
          bindings.set(existing, finding.ghsaId)
        }
        // matching reads only id + aliases, so ids learned here must become
        // aliases for later findings to match; a second GHSA is never added
        // to a GHSA-primary entry, mirroring the guards in the matcher
        for (const learned of [finding.ghsaId, finding.cveId]) {
          if (!learned || learned === existing.id || existing.aliases.includes(learned)) continue
          if (learned.startsWith('GHSA-') && existing.id.startsWith('GHSA-')) continue
          existing.aliases.push(learned)
        }
      } else {
        const aliases = [finding.ghsaId, finding.cveId].filter(
          (alias): alias is string => !!alias && alias !== finding.id,
        )
        entry.vulnerabilities.push({
          id: finding.id,
          summary: finding.summary,
          severity: finding.severity,
          aliases,
          cveId: finding.cveId,
          url: finding.url,
          fixedIn: finding.fixedIn,
          sources: ['socket'],
          reachability: finding.reachability,
        })
      }
    }

    entry.vulnerabilities.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
    entry.counts = countBySeverity(entry.vulnerabilities)
  }

  return [...byKey.values()]
}

function sameDatabase(a: string, b: string): boolean {
  return a.slice(0, a.indexOf('-')) === b.slice(0, b.indexOf('-'))
}

/**
 * Repair alias-group pollution among a package's findings. OSV expands each
 * record's aliases to the whole transitive alias group, so two distinct
 * advisories (e.g. an original and its fix-bypass) can cross-list each
 * other's GHSA and CVE ids.
 *
 * Entries are either equivalent (records of one advisory in different
 * databases, like MAL- and GHSA-, which legitimately alias each other) or
 * distinct. Distinct means: their GHSA identities differ, or they come from
 * the same database (the publisher listed them separately), or neither lists
 * the other's primary id. An alias is disputed only when the explicit
 * evidence behind it - a sibling's primary id, or a CVE a source paired with
 * other entries (cveId) - belongs exclusively to distinct entries; ids
 * belonging to an equivalent entry belong to this one too.
 */
function reconcileAliases(vulnerabilities: VulnerabilitySummary[], bindings: GhsaBindings): void {
  if (vulnerabilities.length < 2) return

  const distinct = (a: VulnerabilitySummary, b: VulnerabilitySummary) => {
    const ghsaA = ghsaIdentity(a, bindings)
    const ghsaB = ghsaIdentity(b, bindings)
    return (
      (ghsaA !== undefined && ghsaB !== undefined && ghsaA !== ghsaB) ||
      sameDatabase(a.id, b.id) ||
      (!a.aliases.includes(b.id) && !b.aliases.includes(a.id))
    )
  }

  const byId = new Map(vulnerabilities.map(vuln => [vuln.id, vuln]))
  // A CVE can legitimately be shared by two distinct advisories (two GHSAs,
  // one CVE), so track every source-declared owner per CVE
  const cveOwners = new Map<string, VulnerabilitySummary[]>()
  for (const vuln of vulnerabilities) {
    if (vuln.cveId) cveOwners.set(vuln.cveId, [...(cveOwners.get(vuln.cveId) ?? []), vuln])
  }

  for (const vuln of vulnerabilities) {
    const removed: string[] = []
    const ownedElsewhere = (owner: VulnerabilitySummary) => owner !== vuln && distinct(vuln, owner)
    vuln.aliases = vuln.aliases.filter(alias => {
      const sibling = byId.get(alias)
      const owners = cveOwners.get(alias)
      const belongsToSibling =
        (sibling !== undefined && ownedElsewhere(sibling)) ||
        (owners !== undefined && owners.every(ownedElsewhere))
      if (belongsToSibling) removed.push(alias)
      return !belongsToSibling
    })
    if (removed.length > 0) vuln.disputedAliases = removed
  }
}

function buildSupplyChainPackages(
  packagesByKey: Map<string, PackageQueryInfo>,
  socketAlerts: SocketTreeScan['supplyChainAlerts'],
): PackageSupplyChainInfo[] {
  const result: PackageSupplyChainInfo[] = []
  for (const [key, alerts] of socketAlerts) {
    const treePackage = packagesByKey.get(key)
    if (!treePackage || alerts.length === 0) continue
    result.push({
      name: treePackage.name,
      version: treePackage.version,
      depth: treePackage.depth,
      path: treePackage.path,
      alerts: [...alerts].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]),
    })
  }

  result.sort((a, b) => {
    if (a.depth !== b.depth) return DEPTH_ORDER[a.depth] - DEPTH_ORDER[b.depth]
    const aWorst = a.alerts[0] ? SEVERITY_ORDER[a.alerts[0].severity] : Number.MAX_SAFE_INTEGER
    const bWorst = b.alerts[0] ? SEVERITY_ORDER[b.alerts[0].severity] : Number.MAX_SAFE_INTEGER
    return aWorst - bWorst
  })

  return result
}

/**
 * Analyze entire dependency tree for vulnerabilities, supply-chain alerts and
 * deprecated packages. Queries all configured security data sources (OSV
 * always; Socket when an API key is configured) and merges the findings,
 * reporting per-source status.
 */
export const analyzeDependencyTree = defineCachedFunction(
  async (name: string, version: string): Promise<VulnerabilityTreeResult> => {
    // Resolve all packages in the tree with depth tracking
    const resolved = await resolveDependencyTree(name, version, { trackDepth: true })

    // Convert to array with query info
    const packages: PackageQueryInfo[] = Array.from(resolved.values(), pkg => ({
      name: pkg.name,
      version: pkg.version,
      depth: pkg.depth!,
      path: pkg.path || [],
    }))

    const packagesByKey = new Map(packages.map(pkg => [`${pkg.name}@${pkg.version}`, pkg]))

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
      .sort((a, b) => DEPTH_ORDER[a.depth] - DEPTH_ORDER[b.depth])

    // Query all configured security data sources concurrently
    const [osvScan, socketScan] = await Promise.all([
      runOsvScan(packages),
      querySocketForTree(packages),
    ])

    const ghsaBindings: GhsaBindings = new Map()
    const vulnerablePackages = mergeSocketFindings(
      osvScan.vulnerablePackages,
      packagesByKey,
      socketScan.vulnerabilities,
      ghsaBindings,
    )

    for (const pkg of vulnerablePackages) {
      reconcileAliases(pkg.vulnerabilities, ghsaBindings)
    }

    // Sort by depth (root → direct → transitive), then by severity
    vulnerablePackages.sort((a, b) => {
      if (a.depth !== b.depth) return DEPTH_ORDER[a.depth] - DEPTH_ORDER[b.depth]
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

    const supplyChainPackages = buildSupplyChainPackages(
      packagesByKey,
      socketScan.supplyChainAlerts,
    )

    // Log if OSV produced nothing usable at all
    if (osvScan.status === 'failed') {
      // oxlint-disable-next-line no-console -- critical error logging
      console.error(
        `[dep-analysis] Critical: OSV returned no usable results for ${name}@${version} (${packages.length} packages)`,
      )
    }

    return {
      package: name,
      version,
      vulnerablePackages,
      supplyChainPackages,
      deprecatedPackages,
      totalPackages: packages.length,
      failedQueries: osvScan.failedQueries,
      totalCounts,
      sourceStatus: { osv: osvScan.status, socket: socketScan.status },
    }
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'dependency-analysis',
    getKey: (name: string, version: string) => `v5:${name}@${version}`,
    // Results degraded by a transient source failure (outage, quota
    // exhaustion) are only served from cache briefly, so a blip doesn't
    // strip findings from the cache for a whole hour after recovery
    validate: entry => {
      // a custom validate replaces nitro's default entry.value !== undefined guard
      const result = entry.value
      if (!result) return false
      if (!hasTransientSourceFailure(result.sourceStatus)) return true
      return Date.now() - (entry.mtime ?? 0) < CACHE_MAX_AGE_FIVE_MINUTES * 1000
    },
  },
)

const DIRECT_DEPS_RESOLVE_CONCURRENCY = 20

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
