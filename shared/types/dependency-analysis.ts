/**
 * Dependency Analysis Types
 * Types for vulnerability scanning (via OSV API) and deprecated package detection.
 *
 * @see https://google.github.io/osv.dev/api/
 */

/**
 * Identifier for a security data source that can report vulnerabilities
 */
export type SecuritySourceId = 'osv'

/**
 * Fetch status for a single security data source:
 * - `ok`: all queries succeeded
 * - `partial`: some queries failed; results may be incomplete
 * - `failed`: the source could not be queried at all
 */
export type SecuritySourceStatus = 'ok' | 'partial' | 'failed'

/**
 * Severity levels in priority order (highest first)
 */
export const SEVERITY_LEVELS = ['critical', 'high', 'moderate', 'low'] as const

/**
 * Severity level derived from CVSS score
 */
export type OsvSeverityLevel = (typeof SEVERITY_LEVELS)[number] | 'unknown'

/**
 * Counts by severity level
 */
type SeverityCounts = Record<(typeof SEVERITY_LEVELS)[number], number>
type VulnerabilityCounts = SeverityCounts & { total: number }

/**
 * CVSS severity information from OSV
 */
interface OsvSeverity {
  type: 'CVSS_V3' | 'CVSS_V4'
  score: string
}

/**
 * Reference link for a vulnerability
 */
interface OsvReference {
  type: 'ADVISORY' | 'WEB' | 'PACKAGE' | 'REPORT' | 'FIX' | 'ARTICLE' | 'DETECTION' | 'EVIDENCE'
  url: string
}

/**
 * Version range event from OSV affected data
 * @see https://ossf.github.io/osv-schema/#affectedrangesevents-fields
 */
interface OsvRangeEvent {
  introduced?: string
  fixed?: string
  last_affected?: string
  limit?: string
}

/**
 * Version range from OSV affected data
 */
export interface OsvRange {
  type: 'SEMVER' | 'ECOSYSTEM' | 'GIT'
  events: OsvRangeEvent[]
}

/**
 * Affected package info from OSV
 */
export interface OsvAffected {
  package: {
    ecosystem: string
    name: string
  }
  ranges?: OsvRange[]
  versions?: string[]
  database_specific?: {
    last_known_affected_version_range?: string
  }
}

/**
 * Individual vulnerability record from OSV
 */
export interface OsvVulnerability {
  id: string
  summary?: string
  details?: string
  aliases?: string[]
  modified: string
  published?: string
  severity?: OsvSeverity[]
  references?: OsvReference[]
  affected?: OsvAffected[]
  database_specific?: {
    severity?: string
    cwe_ids?: string[]
    github_reviewed?: boolean
    nvd_published_at?: string
  }
}

/**
 * OSV API query response
 */
export interface OsvQueryResponse {
  vulns?: OsvVulnerability[]
  next_page_token?: string
}

/**
 * Single result from OSV batch query (minimal info - just ID and modified)
 */
interface OsvBatchVulnRef {
  id: string
  modified: string
}

/**
 * Single result in OSV batch response
 */
interface OsvBatchResult {
  vulns?: OsvBatchVulnRef[]
  next_page_token?: string
}

/**
 * OSV batch query response
 * @see https://google.github.io/osv.dev/post-v1-querybatch/
 */
export interface OsvBatchResponse {
  results: OsvBatchResult[]
}

/**
 * Simplified vulnerability info for display
 */
export interface VulnerabilitySummary {
  id: string
  summary: string
  severity: OsvSeverityLevel
  aliases: string[]
  url: string
  /** Version that fixes this vulnerability (if known) */
  fixedIn?: string
  /** Security data sources that reported this vulnerability */
  sources: SecuritySourceId[]
}

/** Depth in dependency tree */
export type DependencyDepth = 'root' | 'direct' | 'transitive'

/**
 * Vulnerability info for a single package in the tree
 */
export interface PackageVulnerabilityInfo {
  name: string
  version: string
  /** Depth in dependency tree: root (0), direct (1), transitive (2+) */
  depth: DependencyDepth
  /** Dependency path from root package */
  path: string[]
  vulnerabilities: VulnerabilitySummary[]
  counts: VulnerabilityCounts
}

/**
 * Deprecated package info in the dependency tree
 */
export interface DeprecatedPackageInfo {
  name: string
  version: string
  /** Depth in dependency tree: root (0), direct (1), transitive (2+) */
  depth: DependencyDepth
  /** Dependency path from root package */
  path: string[]
  /** Deprecation message */
  message: string
}

/**
 * Result of dependency tree analysis
 */
export interface VulnerabilityTreeResult {
  /** Root package name */
  package: string
  /** Root package version */
  version: string
  /** All packages with vulnerabilities in the tree */
  vulnerablePackages: PackageVulnerabilityInfo[]
  /** All deprecated packages in the tree */
  deprecatedPackages: DeprecatedPackageInfo[]
  /** Total packages analyzed */
  totalPackages: number
  /** Number of packages that could not be checked (OSV query failed) */
  failedQueries: number
  /** Per-source fetch status for the security data sources that were queried */
  sourceStatus: Record<SecuritySourceId, SecuritySourceStatus>
  /** Aggregated counts across all packages */
  totalCounts: VulnerabilityCounts
}

interface DependencyTreePackage {
  name: string
  version: string
  /** Unpacked size in bytes (0 when the registry does not report it) */
  size: number
  /** `name@version` of every resolved direct dependency; may form cycles */
  dependencies: string[]
}

/**
 * Dependency tree analysis including every resolved package, starting with the root
 */
export interface DependencyTreeResult extends VulnerabilityTreeResult {
  packages: DependencyTreePackage[]
}

/**
 * Vulnerability info for a direct dependency (no tree depth/path)
 */
export interface DirectVulnerableDependency {
  name: string
  version: string
  counts: VulnerabilityCounts
}

/**
 * Deprecated info for a direct dependency
 */
export interface DirectDeprecatedDependency {
  name: string
  version: string
  message: string
}

/**
 * Health check result for a set of direct dependencies (resolved ranges only)
 */
export interface DirectDependencyHealthResult {
  vulnerable: Record<string, DirectVulnerableDependency>
  deprecated: Record<string, DirectDeprecatedDependency>
}

export interface PackageHealth {
  name: string
  version: string
  /** Unpacked size in bytes (0 when the registry does not report it) */
  size: number
  deprecated: string | null
  vulnerabilities: VulnerabilitySummary[]
}

export interface PackagesHealthResult {
  packages: PackageHealth[]
  /** Number of packages that could not be checked (OSV query failed, invalid name or version) */
  failedQueries: number
}
