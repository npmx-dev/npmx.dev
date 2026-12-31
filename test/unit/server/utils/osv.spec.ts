import type { OsvAffected, OsvVulnerability } from '#shared/types/dependency-analysis'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const { $fetchMock } = vi.hoisted(() => ({ $fetchMock: vi.fn() }))
vi.mock('ofetch', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  $fetch: $fetchMock,
}))

const { fetchOsvVulnerabilityCount, isExcludedByLastKnownAffectedRange, queryOsvDetails } =
  await import('#server/utils/osv')

function vuln(...affected: Array<Omit<OsvAffected, 'package'>>): OsvVulnerability {
  return {
    id: 'GHSA-test',
    modified: '2026-01-01',
    affected: affected.map(entry =>
      Object.assign({ package: { ecosystem: 'npm', name: 'nuxt' } }, entry),
    ),
  }
}

function openRange(introduced: string, upperBound?: string): Omit<OsvAffected, 'package'> {
  return {
    ranges: [{ type: 'ECOSYSTEM', events: [{ introduced }] }],
    ...(upperBound && { database_specific: { last_known_affected_version_range: upperBound } }),
  }
}

const GHSA_VJH5_4X84_XRQP = vuln(
  { ranges: [{ type: 'ECOSYSTEM', events: [{ introduced: '4.0.0' }, { fixed: '4.6.2' }] }] },
  openRange('3.0.0', '< 4.0.0'),
)

describe('isExcludedByLastKnownAffectedRange', () => {
  it.each([
    ['4.6.3', true],
    ['4.6.2', true],
    ['4.6.1', false],
    ['4.0.0-rc.1', false],
    ['3.21.0', false],
  ])('handles an unpatched range bounded by database_specific (%s)', (version, expected) => {
    expect(isExcludedByLastKnownAffectedRange(GHSA_VJH5_4X84_XRQP, 'nuxt', version)).toBe(expected)
  })

  it('keeps open-ended ranges without an upper bound', () => {
    expect(isExcludedByLastKnownAffectedRange(vuln(openRange('3.0.0')), 'nuxt', '9.0.0')).toBe(
      false,
    )
  })

  it('keeps matches when the upper bound cannot be parsed', () => {
    const advisory = vuln(openRange('3.0.0', 'not a range'))
    expect(isExcludedByLastKnownAffectedRange(advisory, 'nuxt', '9.0.0')).toBe(false)
  })

  it('keeps versions listed explicitly', () => {
    const advisory = vuln({ ...openRange('3.0.0', '< 4.0.0'), versions: ['4.1.0'] })
    expect(isExcludedByLastKnownAffectedRange(advisory, 'nuxt', '4.1.0')).toBe(false)
  })

  it('treats last_affected as an inclusive bound', () => {
    const advisory = vuln(
      { ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { last_affected: '2.0.0' }] }] },
      openRange('1.0.0', '< 2.0.0'),
    )
    expect(isExcludedByLastKnownAffectedRange(advisory, 'nuxt', '2.0.0')).toBe(false)
  })

  it('ignores affected entries for other packages', () => {
    const advisory: OsvVulnerability = {
      id: 'GHSA-test',
      modified: '2026-01-01',
      affected: [
        { package: { ecosystem: 'npm', name: 'other' }, ...openRange('3.0.0', '< 4.0.0') },
      ],
    }
    expect(isExcludedByLastKnownAffectedRange(advisory, 'nuxt', '4.6.3')).toBe(false)
  })
})

function finding(id: string) {
  return { id, summary: id, database_specific: { severity: 'HIGH' } }
}

describe('queryOsvDetails', () => {
  const pkg = { name: 'test-pkg', version: '1.0.0', depth: 'direct' as const, path: [] }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('is complete when every page was fetched', async () => {
    $fetchMock
      .mockResolvedValueOnce({ vulns: [finding('GHSA-1')], next_page_token: 'page-2' })
      .mockResolvedValueOnce({ vulns: [finding('GHSA-2')] })

    const result = await queryOsvDetails(pkg)

    expect(result.complete).toBe(true)
    expect(result.info?.vulnerabilities.map(entry => entry.id)).toEqual(['GHSA-1', 'GHSA-2'])
  })

  it('keeps fetched findings but is incomplete when still paginated at the cap', async () => {
    let page = 0
    $fetchMock.mockImplementation(async () => ({
      vulns: [finding(`GHSA-${++page}`)],
      next_page_token: 'more',
    }))

    const result = await queryOsvDetails(pkg)

    expect(result.complete).toBe(false)
    expect($fetchMock).toHaveBeenCalledTimes(5)
    expect(result.info?.vulnerabilities.map(entry => entry.id).sort()).toEqual([
      'GHSA-1',
      'GHSA-2',
      'GHSA-3',
      'GHSA-4',
      'GHSA-5',
    ])
  })

  it('keeps earlier pages but is incomplete when a continuation request fails', async () => {
    $fetchMock
      .mockResolvedValueOnce({ vulns: [finding('GHSA-1')], next_page_token: 'page-2' })
      .mockRejectedValueOnce(new Error('OSV continuation failed'))

    const result = await queryOsvDetails(pkg)

    expect(result.complete).toBe(false)
    expect(result.info?.vulnerabilities.map(entry => entry.id)).toEqual(['GHSA-1'])
  })

  it('has no findings and is incomplete when the first request fails', async () => {
    $fetchMock.mockRejectedValue(new Error('OSV API error'))

    await expect(queryOsvDetails(pkg)).resolves.toEqual({ info: null, complete: false })
  })
})

describe('fetchOsvVulnerabilityCount', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('returns the number of vulnerabilities', async () => {
    $fetchMock.mockResolvedValue({ vulns: [finding('GHSA-1'), finding('GHSA-2')] })

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBe(2)
  })

  it('returns 0 when no vulnerabilities are found', async () => {
    $fetchMock.mockResolvedValue({})

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBe(0)
  })

  it('counts findings across every page, bounding each request with an abort signal', async () => {
    $fetchMock
      .mockResolvedValueOnce({ vulns: [finding('GHSA-1')], next_page_token: 'page-2' })
      .mockResolvedValueOnce({ vulns: [finding('GHSA-2')] })

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBe(2)
    expect($fetchMock.mock.calls[1]?.[1]?.body).toMatchObject({ page_token: 'page-2' })
    for (const [, options] of $fetchMock.mock.calls) {
      expect(options.signal).toBeInstanceOf(AbortSignal)
      expect(options).not.toHaveProperty('timeout')
    }
  })

  it('returns null (not a partial count) when results are still paginated at the cap', async () => {
    $fetchMock.mockResolvedValue({ vulns: [finding('GHSA-1')], next_page_token: 'more' })

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBeNull()
  })

  it('returns null (not a partial count) when a continuation request fails', async () => {
    $fetchMock
      .mockResolvedValueOnce({ vulns: [finding('GHSA-1')], next_page_token: 'page-2' })
      .mockRejectedValueOnce(new Error('OSV continuation failed'))

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBeNull()
  })

  it('returns null when filtering findings fails', async () => {
    const malformed = {
      id: 'GHSA-malformed',
      modified: '2026-01-01',
      affected: [{ ranges: [] }],
    } as unknown as OsvVulnerability
    $fetchMock.mockResolvedValue({ vulns: [malformed] })

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBeNull()
  })

  it('excludes findings outside the last known affected range', async () => {
    $fetchMock.mockResolvedValue({
      vulns: [finding('GHSA-1'), vuln(openRange('3.0.0', '< 4.0.0'))],
    })

    await expect(fetchOsvVulnerabilityCount('nuxt', '4.6.3')).resolves.toBe(1)
  })

  it('returns null (not 0) when the query fails', async () => {
    $fetchMock.mockRejectedValue(new Error('OSV API error'))

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBeNull()
  })
})
