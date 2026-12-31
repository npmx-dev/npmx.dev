import { describe, expect, it } from 'vite-plus/test'
import { getAdvisoryLinks } from '#shared/utils/advisory-ids'

describe('getAdvisoryLinks', () => {
  it('links both the GHSA id and its single CVE alias', () => {
    expect(
      getAdvisoryLinks({
        id: 'GHSA-aaaa-bbbb-cccc',
        url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
        aliases: ['CVE-2024-0001'],
      }),
    ).toEqual([
      {
        label: 'GHSA-aaaa-bbbb-cccc',
        url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
      },
      { label: 'CVE-2024-0001', url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0001' },
    ])
  })

  it('omits the CVE when the alias group lists more than one', () => {
    // the group joins distinct advisories, so neither CVE is known to be this one
    expect(
      getAdvisoryLinks({
        id: 'GHSA-aaaa-bbbb-cccc',
        url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
        aliases: ['CVE-2024-0001', 'CVE-2024-0002'],
      }),
    ).toEqual([
      {
        label: 'GHSA-aaaa-bbbb-cccc',
        url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
      },
    ])
  })

  it('links both the CVE id and its single GHSA alias', () => {
    expect(
      getAdvisoryLinks({
        id: 'CVE-2024-0001',
        url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0001',
        aliases: ['GHSA-aaaa-bbbb-cccc'],
      }),
    ).toEqual([
      {
        label: 'GHSA-aaaa-bbbb-cccc',
        url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
      },
      { label: 'CVE-2024-0001', url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0001' },
    ])
  })

  it('falls back to the finding id and url when it has neither', () => {
    expect(
      getAdvisoryLinks({
        id: 'MAL-2024-1234',
        url: 'https://osv.dev/vulnerability/MAL-2024-1234',
        aliases: [],
      }),
    ).toEqual([{ label: 'MAL-2024-1234', url: 'https://osv.dev/vulnerability/MAL-2024-1234' }])
  })

  it('replaces a non-GHSA, non-CVE finding id with its single CVE alias', () => {
    expect(
      getAdvisoryLinks({
        id: 'MAL-2024-1234',
        url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0001',
        aliases: ['CVE-2024-0001'],
      }),
    ).toEqual([{ label: 'CVE-2024-0001', url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0001' }])
  })

  it('links the finding on OSV rather than an arbitrary one of several CVE aliases', () => {
    expect(
      getAdvisoryLinks({
        id: 'MAL-2024-1234',
        url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0001',
        aliases: ['CVE-2024-0001', 'CVE-2024-0002'],
      }),
    ).toEqual([{ label: 'MAL-2024-1234', url: 'https://osv.dev/vulnerability/MAL-2024-1234' }])
  })

  it('prefers a CVE a source paired explicitly, even when the aliases are ambiguous', () => {
    expect(
      getAdvisoryLinks({
        id: 'GHSA-aaaa-bbbb-cccc',
        url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
        aliases: ['CVE-2024-0001', 'CVE-2024-0002'],
        cveId: 'CVE-2024-0002',
      }),
    ).toEqual([
      {
        label: 'GHSA-aaaa-bbbb-cccc',
        url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
      },
      { label: 'CVE-2024-0002', url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0002' },
    ])
  })

  it('never shows a synthetic SOCKET- id', () => {
    expect(
      getAdvisoryLinks({
        id: 'SOCKET-abc123',
        url: 'https://socket.dev/npm/package/x',
        aliases: [],
      }),
    ).toEqual([])
  })
})
