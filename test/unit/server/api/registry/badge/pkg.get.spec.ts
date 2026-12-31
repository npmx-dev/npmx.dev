import type { H3Event } from 'nitro/h3'
import type { Packument } from '#shared/types/npm-registry'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { parsePackageParams } from '#server/utils/parse-package-params'

const fetchNpmPackageMock = vi.hoisted(() => vi.fn())
const getRouterParamMock = vi.hoisted(() => vi.fn())
const getQueryMock = vi.hoisted(() => vi.fn())
const $fetchMock = vi.hoisted(() => vi.fn())

vi.mock('ofetch', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  $fetch: $fetchMock,
}))

vi.mock('#server/utils/npm', () => ({
  assertValidPackageName: vi.fn(),
  fetchNpmPackage: fetchNpmPackageMock,
}))

vi.mock('nitro/cache', () => ({
  defineCachedHandler: (fn: Function) => fn,
  defineCachedFunction: (fn: Function) => fn,
}))

vi.mock('nitro/h3', () => ({
  getRouterParam: getRouterParamMock,
  getQuery: getQueryMock,
}))

vi.mock('nuxt/server', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createError: vi.fn((options: unknown) => options),
}))

vi.stubGlobal('parsePackageParams', parsePackageParams)

const handler = (await import('#server/api/registry/badge/[type]/[...pkg].get'))
  .default as unknown as (event: H3Event) => Promise<string>

const fakeEvent = { res: { headers: new Headers() } } as unknown as H3Event

const vuln = (id: string) => ({
  id,
  modified: '2026-10-22',
  affected: [
    {
      package: { ecosystem: 'npm', name: 'my-pkg' },
      ranges: [{ type: 'SEMVER', events: [{ introduced: '0.0.0' }] }],
    },
  ],
})

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('badge API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getQueryMock.mockReturnValue({})
    getRouterParamMock.mockImplementation((_event: unknown, name: string) => {
      if (name === 'type') return 'license'
      if (name === 'pkg') return 'my-pkg'
      return undefined
    })
  })

  it('normalizes object-shaped licenses before rendering SVG', async () => {
    fetchNpmPackageMock.mockResolvedValue({
      '_id': 'my-pkg',
      '_rev': '1',
      'name': 'my-pkg',
      'dist-tags': { latest: '1.0.0' },
      'versions': {
        '1.0.0': { version: '1.0.0', license: { type: 'MIT' } },
      },
      'time': {},
    } as unknown as Packument)

    const svg = await handler(fakeEvent)

    expect(svg).toContain('>MIT<')
    expect(svg).not.toContain('[object Object]')
  })

  it('omits vulnerabilities excluded by last_known_affected_version_range', async () => {
    getRouterParamMock.mockImplementation((_event: unknown, name: string) => {
      if (name === 'type') return 'vulnerabilities'
      if (name === 'pkg') return 'nuxt'
      return undefined
    })
    fetchNpmPackageMock.mockResolvedValue({
      'name': 'nuxt',
      'dist-tags': { latest: '4.6.3' },
      'versions': { '4.6.3': { version: '4.6.3' } },
      'time': {},
    } as unknown as Packument)
    $fetchMock.mockResolvedValue({
      vulns: [
        {
          id: 'GHSA-vjh5-4x84-xrqp',
          modified: '2026-10-22',
          affected: [
            {
              package: { ecosystem: 'npm', name: 'nuxt' },
              ranges: [{ type: 'SEMVER', events: [{ introduced: '3.0.0' }] }],
              database_specific: { last_known_affected_version_range: '< 4.0.0' },
            },
          ],
        },
      ],
    })

    const svg = await handler(fakeEvent)

    expect($fetchMock).toHaveBeenCalledWith(
      'https://api.osv.dev/v1/query',
      expect.objectContaining({
        body: { package: { name: 'nuxt', ecosystem: 'npm' }, version: '4.6.3' },
      }),
    )
    expect(svg).toContain('>0<')
  })

  describe('vulnerabilities badge', () => {
    beforeEach(() => {
      getRouterParamMock.mockImplementation((_event: unknown, name: string) => {
        if (name === 'type') return 'vulnerabilities'
        if (name === 'pkg') return 'my-pkg'
        return undefined
      })
      fetchNpmPackageMock.mockResolvedValue({
        'name': 'my-pkg',
        'dist-tags': { latest: '1.0.0' },
        'versions': { '1.0.0': { version: '1.0.0' } },
        'time': {},
      } as unknown as Packument)
    })

    it('passes an abort signal so a hung OSV request cannot stall the badge', async () => {
      $fetchMock.mockResolvedValue({})

      const svg = await handler(fakeEvent)

      expect($fetchMock).toHaveBeenCalledWith(
        'https://api.osv.dev/v1/query',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      )
      expect(svg).toContain('>0<')
      expect(svg).toContain('#22c55e')
    })

    it('renders the count when OSV reports vulnerabilities', async () => {
      $fetchMock.mockResolvedValue({ vulns: [vuln('GHSA-1')] })

      const svg = await handler(fakeEvent)

      expect(svg).toContain('>1<')
      expect(svg).toContain('#ef4444')
    })

    it('renders an unknown badge when the OSV request fails', async () => {
      $fetchMock.mockRejectedValue(new Error('network down'))

      const svg = await handler(fakeEvent)

      expect(svg).toContain('>unknown<')
      expect(svg).toContain('#64748b')
      expect(svg).not.toContain('>0<')
    })

    it('renders an unknown badge when OSV responds with an error status', async () => {
      // $fetch rejects on an error status, with the error body attached
      $fetchMock.mockRejectedValue(
        Object.assign(new Error('429 Too Many Requests'), {
          statusCode: 429,
          data: { message: 'rate limited' },
        }),
      )

      const svg = await handler(fakeEvent)

      expect(svg).toContain('>unknown<')
      expect(svg).not.toContain('>0<')
    })

    it('counts vulnerabilities across followed pages', async () => {
      $fetchMock
        .mockResolvedValueOnce({ vulns: [vuln('GHSA-1')], next_page_token: 'next' })
        .mockResolvedValueOnce({ vulns: [vuln('GHSA-2')] })

      const svg = await handler(fakeEvent)

      expect($fetchMock).toHaveBeenCalledTimes(2)
      expect($fetchMock.mock.calls[1]?.[1]?.body).toMatchObject({ page_token: 'next' })
      expect(svg).toContain('>2<')
    })

    it('renders an unknown badge when results are still paginated after the page cap', async () => {
      $fetchMock.mockImplementation(async () => ({
        vulns: [vuln('GHSA-1')],
        next_page_token: 'more',
      }))

      const svg = await handler(fakeEvent)

      expect(svg).toContain('>unknown<')
      expect(svg).not.toMatch(/>\d+</)
    })
  })
})
