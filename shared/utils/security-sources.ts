import type {
  PackageVulnerabilityInfo,
  SecuritySourceId,
  SecuritySourceStatus,
} from '../types/dependency-analysis'

/** socket.dev package page for a given npm package (also the attribution link) */
export function getSocketPackageUrl(packageName: string): string {
  return `https://socket.dev/npm/package/${packageName}`
}

/**
 * Whether any source failed for a (possibly transient) reason - an outage,
 * quota exhaustion, or a partially-completed scan. Used to cache such results
 * for a much shorter time than complete ones, so a blip doesn't strip
 * findings from caches for an hour. `unconfigured` is deliberately excluded:
 * it is a stable deployment state.
 */
export function hasTransientSourceFailure(
  sourceStatus: Partial<Record<SecuritySourceId, SecuritySourceStatus>>,
): boolean {
  return Object.values(sourceStatus).some(
    status => status === 'failed' || status === 'unavailable' || status === 'partial',
  )
}

/** Count vulnerabilities by severity level ('unknown' contributes only to the total) */
export function countBySeverity(
  vulnerabilities: PackageVulnerabilityInfo['vulnerabilities'],
): PackageVulnerabilityInfo['counts'] {
  const counts = { total: vulnerabilities.length, critical: 0, high: 0, moderate: 0, low: 0 }
  for (const vuln of vulnerabilities) {
    if (vuln.severity !== 'unknown') counts[vuln.severity]++
  }
  return counts
}
