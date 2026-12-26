import type { VulnerabilitySummary } from '../types/dependency-analysis'

export interface AdvisoryLink {
  label: string
  url: string
}

/**
 * People search by either the GHSA or the CVE id, so show both, each linked
 * to its registry. OSV alias groups can join distinct advisories that
 * cross-list each other's ids, so an aliased id is only shown when it is
 * unambiguous (exactly one candidate of that kind), unless a source paired
 * the CVE explicitly (`cveId`).
 */
export function getAdvisoryLinks(
  vuln: Pick<VulnerabilitySummary, 'id' | 'url' | 'aliases' | 'cveId'>,
): AdvisoryLink[] {
  const ghsaAliases = vuln.aliases.filter(alias => alias.startsWith('GHSA-'))
  const cveAliases = vuln.aliases.filter(alias => alias.startsWith('CVE-'))
  const ghsa = vuln.id.startsWith('GHSA-')
    ? vuln.id
    : ghsaAliases.length === 1
      ? ghsaAliases[0]
      : undefined
  const cve = vuln.id.startsWith('CVE-')
    ? vuln.id
    : (vuln.cveId ?? (cveAliases.length === 1 ? cveAliases[0] : undefined))

  const links: AdvisoryLink[] = []
  if (ghsa) links.push({ label: ghsa, url: `https://github.com/advisories/${ghsa}` })
  if (cve) links.push({ label: cve, url: `https://nvd.nist.gov/vuln/detail/${cve}` })
  // synthetic SOCKET-* ids are internal keys, not something to show or search for
  if (links.length === 0 && !vuln.id.startsWith('SOCKET-')) {
    // the server builds `url` from the first CVE alias, which is an arbitrary
    // pick once the group lists several, so link the finding itself instead
    const url = cveAliases.length > 1 ? `https://osv.dev/vulnerability/${vuln.id}` : vuln.url
    links.push({ label: vuln.id, url })
  }
  return links
}
