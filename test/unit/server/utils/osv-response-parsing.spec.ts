import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const { fetchOsvVulnerabilityCount, queryOsvDetails } = await import('#server/utils/osv')

function jsonResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

function finding(id: string) {
  return { id, summary: id, modified: '2026-01-01' }
}

describe('OSV response parsing', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('returns null when the first page has malformed JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse('{"vulns":'))

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBeNull()
  })

  it('returns null when a continuation page has malformed JSON', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(JSON.stringify({ vulns: [finding('GHSA-1')], next_page_token: 'page-2' })),
      )
      .mockResolvedValueOnce(jsonResponse('{"vulns":'))

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBeNull()
  })

  it('returns 0 for a valid empty JSON object', async () => {
    fetchMock.mockResolvedValue(jsonResponse('{}'))

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBe(0)
  })

  it('counts findings across valid JSON pages', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(JSON.stringify({ vulns: [finding('GHSA-1')], next_page_token: 'page-2' })),
      )
      .mockResolvedValueOnce(
        jsonResponse(JSON.stringify({ vulns: [finding('GHSA-2'), finding('GHSA-3')] })),
      )

    await expect(fetchOsvVulnerabilityCount('test-pkg', '1.0.0')).resolves.toBe(3)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('reports details as incomplete when the first page has malformed JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse('{"vulns":'))

    await expect(
      queryOsvDetails({ name: 'test-pkg', version: '1.0.0', depth: 'direct', path: [] }),
    ).resolves.toEqual({ info: null, complete: false })
  })
})
