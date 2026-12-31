import type { SocketVulnerabilityFinding } from '#server/utils/socket'
import { describe, expect, it, vi, beforeEach } from 'vite-plus/test'

function orderFindings<T>(reverse: boolean, findings: T[]): T[] {
  return reverse ? findings.toReversed() : findings
}

const { $fetchMock } = vi.hoisted(() => ({ $fetchMock: vi.fn() }))
vi.mock('nitro/cache', () => ({ defineCachedFunction: (fn: Function) => fn }))
vi.mock('ofetch', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  $fetch: $fetchMock,
}))
const fetchNpmPackageAbbreviatedMock = vi.fn()
vi.stubGlobal('fetchNpmPackageAbbreviated', fetchNpmPackageAbbreviatedMock)

// Import module under test
const { analyzeDependencyTree, analyzeDirectDependencyHealth } =
  await import('#server/utils/dependency-analysis')

// Mock the dependency resolver
vi.mock('#server/utils/dependency-resolver', () => ({
  resolveDependencyTree: vi.fn(),
}))

// Mock the Socket client's HTTP layer (covered by socket.spec.ts) while
// keeping pure helpers like strongerReachability real
vi.mock('#server/utils/socket', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  querySocketForTree: vi.fn(),
}))

const { resolveDependencyTree } = await import('#server/utils/dependency-resolver')
const { querySocketForTree } = await import('#server/utils/socket')

type SocketScan = Awaited<ReturnType<typeof querySocketForTree>>

function mockSocketScan(scan: Partial<SocketScan> = {}) {
  vi.mocked(querySocketForTree).mockResolvedValue({
    status: 'unconfigured',
    vulnerabilities: new Map(),
    supplyChainAlerts: new Map(),
    ...scan,
  })
}

/**
 * Helper to create mock $fetch that handles the two-step OSV API pattern:
 * 1. Batch query to /v1/querybatch - returns which packages have vulns (just IDs)
 * 2. Individual queries to /v1/query - returns full vuln details for affected packages
 *
 * @param batchResults - Array of results for batch query (vulns array per package, in order)
 * @param detailResults - Map of package key to full vuln details for individual queries
 */
function mockOsvApi(
  batchResults: Array<{ vulns?: Array<{ id: string; modified: string }> }>,
  detailResults: Map<string, { vulns?: Array<Record<string, unknown>> }> = new Map(),
) {
  $fetchMock.mockImplementation(async (url: string, options?: { body?: unknown }) => {
    if (url === 'https://api.osv.dev/v1/querybatch') {
      return { results: batchResults }
    }
    if (url === 'https://api.osv.dev/v1/query') {
      const body = options?.body as { package: { name: string }; version: string }
      const key = `${body.package.name}@${body.version}`
      return detailResults.get(key) || { vulns: [] }
    }
    throw new Error(`Unexpected fetch to ${url}`)
  })
}

function mockNuxt(vulns: Array<Record<string, unknown> & { id: string }>) {
  vi.mocked(resolveDependencyTree).mockResolvedValue(
    new Map([
      [
        'nuxt@4.6.3',
        {
          name: 'nuxt',
          version: '4.6.3',
          size: 1000,
          optional: false,
          depth: 'root' as const,
          path: ['nuxt@4.6.3'],
          tarballUrl: 'https://example.com/nuxt-4.6.3.tgz',
        },
      ],
    ]),
  )
  mockOsvApi(
    [{ vulns: vulns.map(({ id }) => ({ id, modified: '2026-10-22' })) }],
    new Map([['nuxt@4.6.3', { vulns }]]),
  )
}

interface OsvBatchQuery {
  package: { name: string; ecosystem: string }
  version: string
  page_token?: string
}

function packageNames(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `pkg-${i}`)
}

function resolvedPackages(names: string[]) {
  return new Map(
    names.map(name => [
      `${name}@1.0.0`,
      {
        name,
        version: '1.0.0',
        size: 100,
        optional: false,
        depth: 'transitive' as const,
        path: ['root@1.0.0', `${name}@1.0.0`],
        tarballUrl: `https://example.com/${name}-1.0.0.tgz`,
      },
    ]),
  )
}

function batchQueries(options?: { body?: unknown }): OsvBatchQuery[] {
  return (options?.body as { queries: OsvBatchQuery[] } | undefined)?.queries ?? []
}

interface OsvBatchPage {
  results: Array<{ vulns?: Array<{ id: string; modified: string }>; next_page_token?: string }>
}

function mockPaginatedOsv(pages: OsvBatchPage[]): OsvBatchQuery[][] {
  const calls: OsvBatchQuery[][] = []
  $fetchMock.mockImplementation(async (url: string, request?: { body?: unknown }) => {
    if (url === 'https://api.osv.dev/v1/query') {
      const body = request?.body as { package: { name: string } }
      return {
        vulns: [
          {
            id: `GHSA-${body.package.name}`,
            summary: 'A vulnerability',
            database_specific: { severity: 'MEDIUM' },
          },
        ],
      }
    }
    calls.push(batchQueries(request))
    return pages[calls.length - 1] ?? { results: [] }
  })
  return calls
}

function mockBatchedOsv(
  vulnerable: Set<string>,
  options: { failChunk?: (call: number) => boolean } = {},
): OsvBatchQuery[][] {
  const calls: OsvBatchQuery[][] = []
  $fetchMock.mockImplementation(async (url: string, request?: { body?: unknown }) => {
    if (url === 'https://api.osv.dev/v1/querybatch') {
      const queries = batchQueries(request)
      calls.push(queries)
      if (options.failChunk?.(calls.length)) throw new Error('OSV batch chunk failed')
      return {
        results: queries.map(query =>
          vulnerable.has(query.package.name)
            ? { vulns: [{ id: `GHSA-${query.package.name}`, modified: '2024-01-01' }] }
            : { vulns: [] },
        ),
      }
    }
    if (url === 'https://api.osv.dev/v1/query') {
      const body = request?.body as { package: { name: string } }
      return {
        vulns: [
          {
            id: `GHSA-${body.package.name}`,
            summary: 'A vulnerability',
            database_specific: { severity: 'HIGH' },
          },
        ],
      }
    }
    throw new Error(`Unexpected fetch to ${url}`)
  })
  return calls
}

function mockDirectOsv(detail: (request?: { body?: unknown }) => unknown) {
  $fetchMock.mockImplementation(async (url: string, request?: { body?: unknown }) =>
    url === 'https://api.osv.dev/v1/querybatch'
      ? { results: [{ vulns: [{ id: 'GHSA-a', modified: '2024-01-01' }] }] }
      : detail(request),
  )
}

describe('dependency-analysis', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Default: Socket is not configured (no key), contributing no findings
    mockSocketScan()
  })

  describe('analyzeDependencyTree', () => {
    it('returns empty result when no packages have vulnerabilities', async () => {
      const mockResolved = new Map([
        [
          'test-pkg@1.0.0',
          {
            name: 'test-pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['test-pkg@1.0.0'],
            tarballUrl: 'https://example.com/test-pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Mock batch API returning no vulnerabilities
      mockOsvApi([{ vulns: [] }])

      const result = await analyzeDependencyTree('test-pkg', '1.0.0')

      expect(result.package).toBe('test-pkg')
      expect(result.version).toBe('1.0.0')
      expect(result.vulnerablePackages).toHaveLength(0)
      expect(result.totalPackages).toBe(1)
      expect(result.failedQueries).toBe(0)
      expect(result.totalCounts).toEqual({ total: 0, critical: 0, high: 0, moderate: 0, low: 0 })
      expect(result.sourceStatus).toEqual({ osv: 'ok', socket: 'unconfigured' })
    })

    it('tracks failed queries when OSV batch API fails', async () => {
      // Suppress expected console output from error path
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.spyOn(console, 'error').mockImplementation(() => {})

      const mockResolved = new Map([
        [
          'test-pkg@1.0.0',
          {
            name: 'test-pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['test-pkg@1.0.0'],
            tarballUrl: 'https://example.com/test-pkg-1.0.0.tgz',
          },
        ],
        [
          'dep-a@2.0.0',
          {
            name: 'dep-a',
            version: '2.0.0',
            size: 500,
            optional: false,
            depth: 'direct' as const,
            path: ['test-pkg@1.0.0', 'dep-a@2.0.0'],
            tarballUrl: 'https://example.com/dep-a-2.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Batch query fails entirely
      $fetchMock.mockRejectedValue(new Error('OSV API error'))

      const result = await analyzeDependencyTree('test-pkg', '1.0.0')

      // When batch fails, all packages are counted as failed
      expect(result.failedQueries).toBe(2)
      expect(result.totalPackages).toBe(2)
      expect(result.sourceStatus).toEqual({ osv: 'failed', socket: 'unconfigured' })
    })

    it('reports partial source status when some detail queries fail', async () => {
      // Suppress expected console output from error path
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      const mockResolved = new Map([
        [
          'test-pkg@1.0.0',
          {
            name: 'test-pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['test-pkg@1.0.0'],
            tarballUrl: 'https://example.com/test-pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Batch succeeds and reports a vulnerable package, but the detail query fails
      $fetchMock.mockImplementation(async (url: string) => {
        if (url === 'https://api.osv.dev/v1/querybatch') {
          return { results: [{ vulns: [{ id: 'GHSA-test', modified: '2024-01-01' }] }] }
        }
        throw new Error('OSV detail query failed')
      })

      const result = await analyzeDependencyTree('test-pkg', '1.0.0')

      expect(result.vulnerablePackages).toHaveLength(0)
      expect(result.failedQueries).toBe(1)
      expect(result.sourceStatus).toEqual({ osv: 'partial', socket: 'unconfigured' })
    })

    it('correctly counts vulnerabilities by severity', async () => {
      const mockResolved = new Map([
        [
          'vuln-pkg@1.0.0',
          {
            name: 'vuln-pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['vuln-pkg@1.0.0'],
            tarballUrl: 'https://example.com/vuln-pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Mock batch API returns vuln IDs, then detail query returns full info
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-1', modified: '2024-01-01' }] }],
        new Map([
          [
            'vuln-pkg@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-1',
                  summary: 'Critical vuln',
                  database_specific: { severity: 'CRITICAL' },
                },
                { id: 'GHSA-2', summary: 'High vuln', database_specific: { severity: 'HIGH' } },
                {
                  id: 'GHSA-3',
                  summary: 'Moderate vuln',
                  database_specific: { severity: 'MODERATE' },
                },
                { id: 'GHSA-4', summary: 'Low vuln', database_specific: { severity: 'LOW' } },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('vuln-pkg', '1.0.0')

      expect(result.vulnerablePackages).toHaveLength(1)
      expect(result.totalCounts).toEqual({ total: 4, critical: 1, high: 1, moderate: 1, low: 1 })
      expect(result.sourceStatus).toEqual({ osv: 'ok', socket: 'unconfigured' })
      // Every vulnerability found via OSV is tagged with its source
      for (const vuln of result.vulnerablePackages[0]!.vulnerabilities) {
        expect(vuln.sources).toEqual(['osv'])
      }

      const pkg = result.vulnerablePackages[0]
      expect(pkg?.counts.critical).toBe(1)
      expect(pkg?.counts.high).toBe(1)
      expect(pkg?.counts.moderate).toBe(1)
      expect(pkg?.counts.low).toBe(1)
    })

    it('includes dependency path in vulnerable packages', async () => {
      const mockResolved = new Map([
        [
          'root@1.0.0',
          {
            name: 'root',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['root@1.0.0'],
            tarballUrl: 'https://example.com/root-1.0.0.tgz',
          },
        ],
        [
          'vuln-dep@2.0.0',
          {
            name: 'vuln-dep',
            version: '2.0.0',
            size: 500,
            optional: false,
            depth: 'transitive' as const,
            path: ['root@1.0.0', 'middle@1.5.0', 'vuln-dep@2.0.0'],
            tarballUrl: 'https://example.com/vuln-dep-2.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Batch: root has no vulns, vuln-dep has vulns
      mockOsvApi(
        [{ vulns: [] }, { vulns: [{ id: 'GHSA-test', modified: '2024-01-01' }] }],
        new Map([
          [
            'vuln-dep@2.0.0',
            {
              vulns: [
                { id: 'GHSA-test', summary: 'Test vuln', database_specific: { severity: 'HIGH' } },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.vulnerablePackages).toHaveLength(1)
      const vulnPkg = result.vulnerablePackages[0]
      expect(vulnPkg?.path).toEqual(['root@1.0.0', 'middle@1.5.0', 'vuln-dep@2.0.0'])
      expect(vulnPkg?.depth).toBe('transitive')
    })

    it('sorts vulnerable packages by depth then severity', async () => {
      const mockResolved = new Map([
        [
          'root@1.0.0',
          {
            name: 'root',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['root@1.0.0'],
            tarballUrl: 'https://example.com/root-1.0.0.tgz',
          },
        ],
        [
          'direct-dep@1.0.0',
          {
            name: 'direct-dep',
            version: '1.0.0',
            size: 500,
            optional: false,
            depth: 'direct' as const,
            path: ['root@1.0.0', 'direct-dep@1.0.0'],
            tarballUrl: 'https://example.com/direct-dep-1.0.0.tgz',
          },
        ],
        [
          'transitive-dep@1.0.0',
          {
            name: 'transitive-dep',
            version: '1.0.0',
            size: 300,
            optional: false,
            depth: 'transitive' as const,
            path: ['root@1.0.0', 'direct-dep@1.0.0', 'transitive-dep@1.0.0'],
            tarballUrl: 'https://example.com/transitive-dep-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // All packages have vulnerabilities
      mockOsvApi(
        [
          { vulns: [{ id: 'GHSA-root', modified: '2024-01-01' }] },
          { vulns: [{ id: 'GHSA-direct', modified: '2024-01-01' }] },
          { vulns: [{ id: 'GHSA-trans', modified: '2024-01-01' }] },
        ],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                { id: 'GHSA-root', summary: 'Root vuln', database_specific: { severity: 'LOW' } },
              ],
            },
          ],
          [
            'direct-dep@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-direct',
                  summary: 'Direct vuln',
                  database_specific: { severity: 'CRITICAL' },
                },
              ],
            },
          ],
          [
            'transitive-dep@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-trans',
                  summary: 'Trans vuln',
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.vulnerablePackages).toHaveLength(3)
      // Should be sorted: root first, then direct, then transitive
      expect(result.vulnerablePackages[0]?.name).toBe('root')
      expect(result.vulnerablePackages[1]?.name).toBe('direct-dep')
      expect(result.vulnerablePackages[2]?.name).toBe('transitive-dep')
    })

    it('generates correct vulnerability URLs for GHSA', async () => {
      const mockResolved = new Map([
        [
          'pkg@1.0.0',
          {
            name: 'pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['pkg@1.0.0'],
            tarballUrl: 'https://example.com/pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-xxxx-yyyy-zzzz', modified: '2024-01-01' }] }],
        new Map([
          [
            'pkg@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-xxxx-yyyy-zzzz',
                  summary: 'Test vuln',
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('pkg', '1.0.0')

      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.url).toBe(
        'https://github.com/advisories/GHSA-xxxx-yyyy-zzzz',
      )
    })

    it('generates correct vulnerability URLs for CVE aliases', async () => {
      const mockResolved = new Map([
        [
          'pkg@1.0.0',
          {
            name: 'pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['pkg@1.0.0'],
            tarballUrl: 'https://example.com/pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      mockOsvApi(
        [{ vulns: [{ id: 'OSV-2024-001', modified: '2024-01-01' }] }],
        new Map([
          [
            'pkg@1.0.0',
            {
              vulns: [
                {
                  id: 'OSV-2024-001',
                  summary: 'Test vuln',
                  aliases: ['CVE-2024-12345'],
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('pkg', '1.0.0')

      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.url).toBe(
        'https://nvd.nist.gov/vuln/detail/CVE-2024-12345',
      )
    })

    it('falls back to OSV URL for other vulnerability IDs', async () => {
      const mockResolved = new Map([
        [
          'pkg@1.0.0',
          {
            name: 'pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['pkg@1.0.0'],
            tarballUrl: 'https://example.com/pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      mockOsvApi(
        [{ vulns: [{ id: 'PYSEC-2024-001', modified: '2024-01-01' }] }],
        new Map([
          [
            'pkg@1.0.0',
            {
              vulns: [
                {
                  id: 'PYSEC-2024-001',
                  summary: 'Test vuln',
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('pkg', '1.0.0')

      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.url).toBe(
        'https://osv.dev/vulnerability/PYSEC-2024-001',
      )
    })

    it('extracts severity from CVSS score when database_specific is missing', async () => {
      const mockResolved = new Map([
        [
          'pkg@1.0.0',
          {
            name: 'pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['pkg@1.0.0'],
            tarballUrl: 'https://example.com/pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-1', modified: '2024-01-01' }] }],
        new Map([
          [
            'pkg@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-1',
                  summary: 'Critical (9.5)',
                  severity: [{ score: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H/9.5' }],
                },
                { id: 'GHSA-2', summary: 'High (7.5)', severity: [{ score: '7.5' }] },
                { id: 'GHSA-3', summary: 'Moderate (5.0)', severity: [{ score: '5.0' }] },
                { id: 'GHSA-4', summary: 'Low (2.0)', severity: [{ score: '2.0' }] },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('pkg', '1.0.0')

      expect(result.totalCounts.critical).toBe(1)
      expect(result.totalCounts.high).toBe(1)
      expect(result.totalCounts.moderate).toBe(1)
      expect(result.totalCounts.low).toBe(1)
    })

    it('collects deprecated packages from the dependency tree', async () => {
      const mockResolved = new Map([
        [
          'root@1.0.0',
          {
            name: 'root',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['root@1.0.0'],
            tarballUrl: 'https://example.com/root-1.0.0.tgz',
          },
        ],
        [
          'deprecated-pkg@2.0.0',
          {
            name: 'deprecated-pkg',
            version: '2.0.0',
            size: 500,
            optional: false,
            depth: 'direct' as const,
            path: ['root@1.0.0', 'deprecated-pkg@2.0.0'],
            deprecated: 'This package is deprecated. Use new-pkg instead.',
            tarballUrl: 'https://example.com/deprecated-pkg-2.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)
      mockOsvApi([{ vulns: [] }, { vulns: [] }])

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.deprecatedPackages).toHaveLength(1)
      expect(result.deprecatedPackages[0]).toEqual({
        name: 'deprecated-pkg',
        version: '2.0.0',
        depth: 'direct',
        path: ['root@1.0.0', 'deprecated-pkg@2.0.0'],
        message: 'This package is deprecated. Use new-pkg instead.',
      })
    })

    it('returns empty deprecatedPackages when none are deprecated', async () => {
      const mockResolved = new Map([
        [
          'root@1.0.0',
          {
            name: 'root',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['root@1.0.0'],
            tarballUrl: 'https://example.com/root-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)
      mockOsvApi([{ vulns: [] }])

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.deprecatedPackages).toHaveLength(0)
    })

    it('sorts deprecated packages by depth (root → direct → transitive)', async () => {
      const mockResolved = new Map([
        [
          'root@1.0.0',
          {
            name: 'root',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['root@1.0.0'],
            deprecated: 'Root is deprecated',
            tarballUrl: 'https://example.com/root-1.0.0.tgz',
          },
        ],
        [
          'transitive-dep@1.0.0',
          {
            name: 'transitive-dep',
            version: '1.0.0',
            size: 300,
            optional: false,
            depth: 'transitive' as const,
            path: ['root@1.0.0', 'direct-dep@1.0.0', 'transitive-dep@1.0.0'],
            deprecated: 'Transitive is deprecated',
            tarballUrl: 'https://example.com/transitive-dep-1.0.0.tgz',
          },
        ],
        [
          'direct-dep@1.0.0',
          {
            name: 'direct-dep',
            version: '1.0.0',
            size: 500,
            optional: false,
            depth: 'direct' as const,
            path: ['root@1.0.0', 'direct-dep@1.0.0'],
            deprecated: 'Direct is deprecated',
            tarballUrl: 'https://example.com/direct-dep-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)
      mockOsvApi([{ vulns: [] }, { vulns: [] }, { vulns: [] }])

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.deprecatedPackages).toHaveLength(3)
      expect(result.deprecatedPackages[0]?.name).toBe('root')
      expect(result.deprecatedPackages[0]?.depth).toBe('root')
      expect(result.deprecatedPackages[1]?.name).toBe('direct-dep')
      expect(result.deprecatedPackages[1]?.depth).toBe('direct')
      expect(result.deprecatedPackages[2]?.name).toBe('transitive-dep')
      expect(result.deprecatedPackages[2]?.depth).toBe('transitive')
    })

    it('extracts correct fixedIn version for the current version range', async () => {
      const mockResolved = new Map([
        [
          'minimist@1.0.0',
          {
            name: 'minimist',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['minimist@1.0.0'],
            tarballUrl: 'https://example.com/minimist-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Mock OSV response with multiple affected ranges (like minimist)
      // Range 1: 0 - 0.2.1, Range 2: 1.0.0 - 1.2.3
      // Version 1.0.0 should match Range 2, so fixedIn should be 1.2.3
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-vh95-rmgr-6w4m', modified: '2024-01-01' }] }],
        new Map([
          [
            'minimist@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-vh95-rmgr-6w4m',
                  summary: 'Prototype Pollution in minimist',
                  database_specific: { severity: 'MODERATE' },
                  affected: [
                    {
                      package: { ecosystem: 'npm', name: 'minimist' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [{ introduced: '0' }, { fixed: '0.2.1' }],
                        },
                      ],
                    },
                    {
                      package: { ecosystem: 'npm', name: 'minimist' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [{ introduced: '1.0.0' }, { fixed: '1.2.3' }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('minimist', '1.0.0')

      expect(result.vulnerablePackages).toHaveLength(1)
      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.fixedIn).toBe('1.2.3')
    })

    it('handles shorthand semver in range events (e.g. introduced "13.0")', async () => {
      const mockResolved = new Map([
        [
          'next@14.2.5',
          {
            name: 'next',
            version: '14.2.5',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['next@14.2.5'],
            tarballUrl: 'https://example.com/next-14.2.5.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Mirrors GHSA-3h52-269p-cp9r: OSV publishes the backport range with a
      // shorthand introduced version ("13.0"), which strict semver rejects
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-3h52-269p-cp9r', modified: '2025-01-01' }] }],
        new Map([
          [
            'next@14.2.5',
            {
              vulns: [
                {
                  id: 'GHSA-3h52-269p-cp9r',
                  summary: 'Information exposure in Next.js dev server',
                  database_specific: { severity: 'LOW' },
                  affected: [
                    {
                      package: { ecosystem: 'npm', name: 'next' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [{ introduced: '15.0.0' }, { fixed: '15.2.2' }],
                        },
                      ],
                    },
                    {
                      package: { ecosystem: 'npm', name: 'next' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [{ introduced: '13.0' }, { fixed: '14.2.30' }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('next', '14.2.5')

      expect(result.vulnerablePackages).toHaveLength(1)
      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.fixedIn).toBe('14.2.30')
    })

    it('extracts correct fixedIn for prerelease versions (e.g., 16.0.0-beta.0)', async () => {
      const mockResolved = new Map([
        [
          'next@16.0.0-beta.0',
          {
            name: 'next',
            version: '16.0.0-beta.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['next@16.0.0-beta.0'],
            tarballUrl: 'https://example.com/next-16.0.0-beta.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Mock OSV response with multiple ranges including prerelease
      // Version 16.0.0-beta.0 should NOT match 13.0.0-15.0.8, but SHOULD match 16.0.0-beta.0-16.0.11
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-test', modified: '2024-01-01' }] }],
        new Map([
          [
            'next@16.0.0-beta.0',
            {
              vulns: [
                {
                  id: 'GHSA-test',
                  summary: 'Test vulnerability',
                  database_specific: { severity: 'HIGH' },
                  affected: [
                    {
                      package: { ecosystem: 'npm', name: 'next' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [{ introduced: '13.0.0' }, { fixed: '15.0.8' }],
                        },
                      ],
                    },
                    {
                      package: { ecosystem: 'npm', name: 'next' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [{ introduced: '16.0.0-beta.0' }, { fixed: '16.0.11' }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('next', '16.0.0-beta.0')

      expect(result.vulnerablePackages).toHaveLength(1)
      // Should match the 16.x range, not the 13-15 range
      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.fixedIn).toBe('16.0.11')
    })

    it('handles multiple introduced/fixed pairs in a single range', async () => {
      const mockResolved = new Map([
        [
          'example@1.5.0',
          {
            name: 'example',
            version: '1.5.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['example@1.5.0'],
            tarballUrl: 'https://example.com/example-1.5.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Single range with multiple introduced/fixed pairs (reintroduced vulnerability)
      // Range: 0-0.2.1, 1.0.0-1.2.3, 1.4.0-1.6.0
      // Version 1.5.0 should match the third interval (1.4.0-1.6.0)
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-multi-range', modified: '2024-01-01' }] }],
        new Map([
          [
            'example@1.5.0',
            {
              vulns: [
                {
                  id: 'GHSA-multi-range',
                  summary: 'Multi-range vulnerability',
                  database_specific: { severity: 'HIGH' },
                  affected: [
                    {
                      package: { ecosystem: 'npm', name: 'example' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [
                            { introduced: '0' },
                            { fixed: '0.2.1' },
                            { introduced: '1.0.0' },
                            { fixed: '1.2.3' },
                            { introduced: '1.4.0' },
                            { fixed: '1.6.0' },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('example', '1.5.0')

      expect(result.vulnerablePackages).toHaveLength(1)
      // Should match the third interval and return its fixed version
      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.fixedIn).toBe('1.6.0')
    })

    it('suggests closest fixedIn when multiple ranges match (backport fix preferred)', async () => {
      const mockResolved = new Map([
        [
          'example@3.4.6',
          {
            name: 'example',
            version: '3.4.6',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['example@3.4.6'],
            tarballUrl: 'https://example.com/example-3.4.6.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Two affected ranges:
      //   Range 1 (broad): >= 3.4.5-foo.2, < 3.5.9-foo.15 (fix: 3.5.9-foo.15)
      //   Range 2 (narrow backport): >= 3.4.5-foo.2, < 3.4.8 (fix: 3.4.8)
      //
      // Version 3.4.6 falls in BOTH ranges.
      // The broad range is listed first, so the current early-return picks 3.5.9-foo.15.
      // But 3.4.8 is the closer/more appropriate fix for someone on 3.4.x.
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-backport', modified: '2024-01-01' }] }],
        new Map([
          [
            'example@3.4.6',
            {
              vulns: [
                {
                  id: 'GHSA-backport',
                  summary: 'Vulnerability with backported fix',
                  database_specific: { severity: 'HIGH' },
                  affected: [
                    {
                      package: { ecosystem: 'npm', name: 'example' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [{ introduced: '3.4.5-foo.2' }, { fixed: '3.5.9-foo.15' }],
                        },
                      ],
                    },
                    {
                      package: { ecosystem: 'npm', name: 'example' },
                      ranges: [
                        {
                          type: 'SEMVER',
                          events: [{ introduced: '3.4.5-foo.2' }, { fixed: '3.4.8' }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('example', '3.4.6')

      expect(result.vulnerablePackages).toHaveLength(1)
      // Should suggest 3.4.8 (the closest fix), not 3.5.9-foo.15
      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.fixedIn).toBe('3.4.8')
    })

    it('returns undefined fixedIn when no matching range has a fixed version', async () => {
      const mockResolved = new Map([
        [
          'pkg@1.0.0',
          {
            name: 'pkg',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['pkg@1.0.0'],
            tarballUrl: 'https://example.com/pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Mock OSV response without affected data
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-no-fix', modified: '2024-01-01' }] }],
        new Map([
          [
            'pkg@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-no-fix',
                  summary: 'Vuln without fix info',
                  database_specific: { severity: 'LOW' },
                  // No affected field
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('pkg', '1.0.0')

      expect(result.vulnerablePackages).toHaveLength(1)
      expect(result.vulnerablePackages[0]?.vulnerabilities[0]?.fixedIn).toBeUndefined()
    })

    describe('last_known_affected_version_range', () => {
      const excluded = {
        id: 'GHSA-vjh5-4x84-xrqp',
        summary: 'Route rules skipped for case-variant paths',
        database_specific: { severity: 'MODERATE' },
        affected: [
          {
            package: { ecosystem: 'npm', name: 'nuxt' },
            ranges: [{ type: 'ECOSYSTEM', events: [{ introduced: '4.0.0' }, { fixed: '4.6.2' }] }],
          },
          {
            package: { ecosystem: 'npm', name: 'nuxt' },
            ranges: [{ type: 'ECOSYSTEM', events: [{ introduced: '3.0.0' }] }],
            database_specific: { last_known_affected_version_range: '< 4.0.0' },
          },
        ],
      }
      const applicable = {
        id: 'GHSA-applicable',
        summary: 'Applicable vuln',
        database_specific: { severity: 'HIGH' },
      }

      it('drops vulnerabilities excluded by last_known_affected_version_range', async () => {
        mockNuxt([excluded])

        const result = await analyzeDependencyTree('nuxt', '4.6.3')

        expect(result.vulnerablePackages).toHaveLength(0)
        expect(result.failedQueries).toBe(0)
        expect(result.totalCounts.total).toBe(0)
      })

      it('keeps applicable vulnerabilities alongside excluded ones', async () => {
        mockNuxt([excluded, applicable])

        const result = await analyzeDependencyTree('nuxt', '4.6.3')

        expect(result.vulnerablePackages).toHaveLength(1)
        expect(result.vulnerablePackages[0]?.vulnerabilities.map(v => v.id)).toEqual([
          'GHSA-applicable',
        ])
        expect(result.totalCounts).toEqual({ total: 1, critical: 0, high: 1, moderate: 0, low: 0 })
      })
    })

    it('returns both vulnerabilities and deprecated packages together', async () => {
      const mockResolved = new Map([
        [
          'root@1.0.0',
          {
            name: 'root',
            version: '1.0.0',
            size: 1000,
            optional: false,
            depth: 'root' as const,
            path: ['root@1.0.0'],
            tarballUrl: 'https://example.com/root-1.0.0.tgz',
          },
        ],
        [
          'vuln-pkg@1.0.0',
          {
            name: 'vuln-pkg',
            version: '1.0.0',
            size: 500,
            optional: false,
            depth: 'direct' as const,
            path: ['root@1.0.0', 'vuln-pkg@1.0.0'],
            tarballUrl: 'https://example.com/vuln-pkg-1.0.0.tgz',
          },
        ],
        [
          'deprecated-pkg@1.0.0',
          {
            name: 'deprecated-pkg',
            version: '1.0.0',
            size: 300,
            optional: false,
            depth: 'direct' as const,
            path: ['root@1.0.0', 'deprecated-pkg@1.0.0'],
            deprecated: 'Use something else',
            tarballUrl: 'https://example.com/deprecated-pkg-1.0.0.tgz',
          },
        ],
      ])
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)

      // Batch: root and deprecated-pkg have no vulns, vuln-pkg has one
      mockOsvApi(
        [{ vulns: [] }, { vulns: [{ id: 'GHSA-vuln', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'vuln-pkg@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-vuln',
                  summary: 'A vulnerability',
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.vulnerablePackages).toHaveLength(1)
      expect(result.vulnerablePackages[0]?.name).toBe('vuln-pkg')
      expect(result.deprecatedPackages).toHaveLength(1)
      expect(result.deprecatedPackages[0]?.name).toBe('deprecated-pkg')
      expect(result.totalPackages).toBe(3)
    })
  })

  describe('OSV batch chunking', () => {
    it('sends a single request when the tree is under the limit', async () => {
      const names = packageNames(10)
      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(names))
      const calls = mockBatchedOsv(new Set(['pkg-3']))

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(calls).toHaveLength(1)
      expect(calls[0]).toHaveLength(10)
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual(['pkg-3'])
      expect(result.failedQueries).toBe(0)
    })

    it('sends a single request at the limit', async () => {
      const names = packageNames(1000)
      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(names))
      const calls = mockBatchedOsv(new Set(['pkg-999']))

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(calls).toHaveLength(1)
      expect(calls[0]).toHaveLength(1000)
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual(['pkg-999'])
      expect(result.failedQueries).toBe(0)
    })

    it('chunks trees over the limit and merges results in order', async () => {
      const names = packageNames(1653)
      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(names))
      const calls = mockBatchedOsv(new Set(['pkg-0', 'pkg-1000', 'pkg-1652']))

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(calls.map(queries => queries.length)).toEqual([1000, 653])
      expect(calls[1]?.[0]?.package.name).toBe('pkg-1000')
      expect(result.totalPackages).toBe(1653)
      expect(result.failedQueries).toBe(0)
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual([
        'pkg-0',
        'pkg-1000',
        'pkg-1652',
      ])
    })

    it('keeps results from successful chunks when one chunk fails', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      const names = packageNames(1200)
      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(names))
      const calls = mockBatchedOsv(new Set(['pkg-3', 'pkg-1003']), {
        failChunk: call => call === 1,
      })

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(calls).toHaveLength(2)
      expect(result.totalPackages).toBe(1200)
      expect(result.failedQueries).toBe(1000)
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual(['pkg-1003'])
    })

    it('keeps indices found before a continuation request fails', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a', 'b']))
      const calls: OsvBatchQuery[][] = []
      $fetchMock.mockImplementation(async (url: string, request?: { body?: unknown }) => {
        if (url === 'https://api.osv.dev/v1/query') {
          return {
            vulns: [
              {
                id: 'GHSA-a',
                summary: 'A vulnerability',
                database_specific: { severity: 'MEDIUM' },
              },
            ],
          }
        }
        calls.push(batchQueries(request))
        if (calls.length === 1) {
          return {
            results: [
              { vulns: [{ id: 'GHSA-a', modified: '2024-01-01' }] },
              { vulns: [], next_page_token: 'page-2' },
            ],
          }
        }
        throw new Error('OSV batch chunk failed')
      })

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(calls).toHaveLength(2)
      expect(result.failedQueries).toBe(1)
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual(['a'])
    })

    it('follows per-query pagination tokens across several pages', async () => {
      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a', 'b']))
      const calls = mockPaginatedOsv([
        { results: [{ vulns: [] }, { vulns: [], next_page_token: 'page-2' }] },
        { results: [{ vulns: [], next_page_token: 'page-3' }] },
        { results: [{ vulns: [{ id: 'GHSA-b', modified: '2024-01-02' }] }] },
      ])

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(calls).toHaveLength(3)
      expect(calls[1]).toHaveLength(1)
      expect(calls[1]?.[0]?.package.name).toBe('b')
      expect(calls[1]?.[0]?.page_token).toBe('page-2')
      expect(calls[1]?.[0]?.version).toBe('1.0.0')
      expect(calls[2]).toHaveLength(1)
      expect(calls[2]?.[0]?.package.name).toBe('b')
      expect(calls[2]?.[0]?.page_token).toBe('page-3')
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual(['b'])
    })

    it('does not duplicate packages whose vulnerabilities span pages', async () => {
      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a', 'b']))
      const calls = mockPaginatedOsv([
        {
          results: [
            { vulns: [{ id: 'GHSA-a', modified: '2024-01-01' }], next_page_token: 'page-2' },
            { vulns: [] },
          ],
        },
        { results: [{ vulns: [{ id: 'GHSA-a-2', modified: '2024-01-02' }] }] },
      ])

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(calls).toHaveLength(2)
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual(['a'])
    })

    it('stops paginating after the page cap', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a']))
      const calls: OsvBatchQuery[][] = []
      $fetchMock.mockImplementation(async (url: string, request?: { body?: unknown }) => {
        if (url === 'https://api.osv.dev/v1/querybatch') {
          calls.push(batchQueries(request))
          return {
            results: [
              {
                vulns: [{ id: 'GHSA-a', modified: '2024-01-01' }],
                next_page_token: 'another-page',
              },
            ],
          }
        }
        return {
          vulns: [
            { id: 'GHSA-a', summary: 'A vulnerability', database_specific: { severity: 'MEDIUM' } },
          ],
        }
      })

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(calls).toHaveLength(5)
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual(['a'])
      expect(result.failedQueries).toBe(0)
    })

    it('counts queries left unanswered at the page cap as failed', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a', 'b']))
      $fetchMock.mockImplementation(async (_url: string, request?: { body?: unknown }) => ({
        // 'b' keeps returning empty pages with a continuation token
        results: batchQueries(request).map(query =>
          query.package.name === 'b'
            ? { vulns: [], next_page_token: 'another-page' }
            : { vulns: [] },
        ),
      }))

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.failedQueries).toBe(1)
      expect(result.sourceStatus.osv).toBe('partial')
    })

    it('follows pagination tokens on the detail query, including past an empty page', async () => {
      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a']))
      // OSV may answer with an empty page plus a token when it hits its time limit
      const detailPages: Record<string, { vulns: unknown[]; next_page_token?: string }> = {
        'first': { vulns: [], next_page_token: 'page-2' },
        'page-2': {
          vulns: [{ id: 'GHSA-low', summary: 'Low', database_specific: { severity: 'LOW' } }],
          next_page_token: 'page-3',
        },
        'page-3': {
          vulns: [{ id: 'GHSA-high', summary: 'High', database_specific: { severity: 'HIGH' } }],
        },
      }
      const detailTokens: Array<string | undefined> = []
      $fetchMock.mockImplementation(async (url: string, request?: { body?: unknown }) => {
        if (url === 'https://api.osv.dev/v1/querybatch') {
          return { results: [{ vulns: [{ id: 'GHSA-low', modified: '2024-01-01' }] }] }
        }
        const token = (request?.body as { page_token?: string } | undefined)?.page_token
        detailTokens.push(token)
        return detailPages[token ?? 'first']
      })

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(detailTokens).toEqual([undefined, 'page-2', 'page-3'])
      // findings from every page are merged, then sorted by severity
      expect(result.vulnerablePackages[0]?.vulnerabilities.map(vuln => vuln.id)).toEqual([
        'GHSA-high',
        'GHSA-low',
      ])
      expect(result.sourceStatus.osv).toBe('ok')
    })

    it('reports a scan as partial when detail results are still paginated at the page cap', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a']))
      $fetchMock.mockImplementation(async (url: string) =>
        url === 'https://api.osv.dev/v1/querybatch'
          ? { results: [{ vulns: [{ id: 'GHSA-a', modified: '2024-01-01' }] }] }
          : {
              vulns: [{ id: 'GHSA-a', summary: 'A', database_specific: { severity: 'HIGH' } }],
              next_page_token: 'more',
            },
      )

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.failedQueries).toBe(1)
      expect(result.sourceStatus.osv).toBe('partial')
      // the findings that were fetched are still shown
      expect(result.vulnerablePackages.map(pkg => pkg.name)).toEqual(['a'])
    })

    it('keeps findings from earlier pages when a detail continuation request fails', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a']))
      $fetchMock.mockImplementation(async (url: string, request?: { body?: unknown }) => {
        if (url === 'https://api.osv.dev/v1/querybatch') {
          return { results: [{ vulns: [{ id: 'GHSA-a', modified: '2024-01-01' }] }] }
        }
        if ((request?.body as { page_token?: string } | undefined)?.page_token) {
          throw new Error('OSV continuation failed')
        }
        return {
          vulns: [{ id: 'GHSA-a', summary: 'A', database_specific: { severity: 'HIGH' } }],
          next_page_token: 'page-2',
        }
      })

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.failedQueries).toBe(1)
      expect(result.sourceStatus.osv).toBe('partial')
      expect(result.vulnerablePackages[0]?.vulnerabilities.map(vuln => vuln.id)).toEqual(['GHSA-a'])
    })

    it('bounds every OSV request, response body included, with an abort signal', async () => {
      vi.mocked(resolveDependencyTree).mockResolvedValue(resolvedPackages(['a', 'b']))
      mockBatchedOsv(new Set(['a']))

      await analyzeDependencyTree('root', '1.0.0')

      const osvCalls = $fetchMock.mock.calls.filter(([url]) =>
        String(url).startsWith('https://api.osv.dev/'),
      )
      expect(osvCalls.map(([url]) => url)).toEqual([
        'https://api.osv.dev/v1/querybatch',
        'https://api.osv.dev/v1/query',
      ])
      for (const [, options] of osvCalls) {
        expect(options.signal).toBeInstanceOf(AbortSignal)
        expect(options).not.toHaveProperty('timeout')
      }
    })
  })

  describe('analyzeDirectDependencyHealth', () => {
    beforeEach(() => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      fetchNpmPackageAbbreviatedMock.mockImplementation(async (name: string) => ({
        'dist-tags': { latest: '1.0.0' },
        'versions': { '1.0.0': { name, version: '1.0.0' } },
      }))
    })

    const page = {
      vulns: [{ id: 'GHSA-a', summary: 'A', database_specific: { severity: 'HIGH' } }],
    }

    it('keeps the warning when detail results are still paginated at the page cap', async () => {
      let pages = 0
      mockDirectOsv(() => {
        pages++
        return {
          vulns: [{ id: `GHSA-${pages}`, database_specific: { severity: 'HIGH' } }],
          next_page_token: 'more',
        }
      })

      const result = await analyzeDirectDependencyHealth({ a: 'latest' })

      expect(result.vulnerable.a?.counts.high).toBe(5)
    })

    it('keeps the warning when a detail continuation request fails', async () => {
      mockDirectOsv(request => {
        if ((request?.body as { page_token?: string } | undefined)?.page_token) {
          throw new Error('OSV continuation failed')
        }
        return { ...page, next_page_token: 'page-2' }
      })

      const result = await analyzeDirectDependencyHealth({ a: 'latest' })

      expect(result.vulnerable.a?.counts.high).toBe(1)
    })
  })

  describe('Socket merging', () => {
    const mockResolved = new Map([
      [
        'root@1.0.0',
        {
          name: 'root',
          version: '1.0.0',
          size: 1000,
          optional: false,
          depth: 'root' as const,
          path: ['root@1.0.0'],
          tarballUrl: 'https://example.com/root-1.0.0.tgz',
        },
      ],
      [
        'dep-a@2.0.0',
        {
          name: 'dep-a',
          version: '2.0.0',
          size: 500,
          optional: false,
          depth: 'direct' as const,
          path: ['root@1.0.0', 'dep-a@2.0.0'],
          tarballUrl: 'https://example.com/dep-a-2.0.0.tgz',
        },
      ],
    ])

    beforeEach(() => {
      vi.mocked(resolveDependencyTree).mockResolvedValue(mockResolved)
    })

    it('merges findings for the same GHSA into one entry tagged with both sources', async () => {
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-shared-0001', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-shared-0001',
                  summary: 'Shared vuln',
                  aliases: ['CVE-2024-1111'],
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'GHSA-shared-0001',
                ghsaId: 'GHSA-shared-0001',
                summary: 'Shared vuln (socket)',
                severity: 'high' as const,
                reachability: 'reachable' as const,
                url: 'https://github.com/advisories/GHSA-shared-0001',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.sourceStatus).toEqual({ osv: 'ok', socket: 'ok' })
      expect(result.vulnerablePackages).toHaveLength(1)
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(1)
      expect(vulns[0]).toMatchObject({
        id: 'GHSA-shared-0001',
        sources: ['osv', 'socket'],
        reachability: 'reachable',
      })
      // deduplicated: counted once
      expect(result.totalCounts).toEqual({ total: 1, critical: 0, high: 1, moderate: 0, low: 0 })
    })

    it('merges by CVE alias when Socket only has a CVE id', async () => {
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-alias-0001', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-alias-0001',
                  summary: 'Aliased vuln',
                  aliases: ['CVE-2024-2222'],
                  database_specific: { severity: 'MODERATE' },
                },
              ],
            },
          ],
        ]),
      )

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'CVE-2024-2222',
                cveId: 'CVE-2024-2222',
                summary: 'Aliased vuln (socket)',
                severity: 'moderate' as const,
                url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-2222',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(1)
      expect(vulns[0]!.sources).toEqual(['osv', 'socket'])
    })

    it('adds Socket-only findings as new entries and packages', async () => {
      mockOsvApi([{ vulns: [] }, { vulns: [] }])

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'dep-a@2.0.0',
            [
              {
                id: 'GHSA-sock-0001',
                ghsaId: 'GHSA-sock-0001',
                summary: 'Socket-only vuln',
                severity: 'critical' as const,
                fixedIn: '2.1.0',
                url: 'https://github.com/advisories/GHSA-sock-0001',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.vulnerablePackages).toHaveLength(1)
      const pkg = result.vulnerablePackages[0]!
      // depth/path filled in from the resolved tree
      expect(pkg).toMatchObject({ name: 'dep-a', version: '2.0.0', depth: 'direct' })
      expect(pkg.path).toEqual(['root@1.0.0', 'dep-a@2.0.0'])
      expect(pkg.vulnerabilities[0]).toMatchObject({
        id: 'GHSA-sock-0001',
        sources: ['socket'],
        fixedIn: '2.1.0',
      })
      expect(pkg.counts).toEqual({ total: 1, critical: 1, high: 0, moderate: 0, low: 0 })
      expect(result.totalCounts.total).toBe(1)
    })

    it('merges by exact GHSA even when alias groups join distinct advisories', async () => {
      // OSV expands aliases to the whole alias group, so two distinct
      // advisories can cross-list each other's GHSA and CVE ids
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-aaaa-0001', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-aaaa-0001',
                  summary: 'Original advisory',
                  aliases: ['CVE-2021-0001', 'CVE-2026-0002', 'GHSA-bbbb-0002'],
                  database_specific: { severity: 'HIGH' },
                },
                {
                  id: 'GHSA-bbbb-0002',
                  summary: 'Fix-bypass advisory',
                  aliases: ['CVE-2021-0001', 'CVE-2026-0002', 'GHSA-aaaa-0001'],
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'GHSA-bbbb-0002',
                ghsaId: 'GHSA-bbbb-0002',
                cveId: 'CVE-2026-0002',
                summary: 'Fix-bypass advisory (socket)',
                severity: 'high' as const,
                url: 'https://github.com/advisories/GHSA-bbbb-0002',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(2)

      const original = vulns.find(vuln => vuln.id === 'GHSA-aaaa-0001')!
      const bypass = vulns.find(vuln => vuln.id === 'GHSA-bbbb-0002')!
      // the Socket finding must land on the advisory it actually names,
      // not on the sibling whose polluted aliases also match its CVE
      expect(bypass.sources).toEqual(['osv', 'socket'])
      expect(bypass.cveId).toBe('CVE-2026-0002')
      expect(original.sources).toEqual(['osv'])
      expect(original.cveId).toBeUndefined()

      // reconciliation strips provably-misattributed aliases (the sibling's
      // primary id, and the CVE the sibling's source paired to itself) and
      // records them so the UI can attribute the bad data
      expect(original.aliases).toEqual(['CVE-2021-0001'])
      expect(original.disputedAliases).toEqual(['CVE-2026-0002', 'GHSA-bbbb-0002'])
      expect(bypass.aliases).toEqual(['CVE-2021-0001', 'CVE-2026-0002'])
      expect(bypass.disputedAliases).toEqual(['GHSA-aaaa-0001'])
    })

    it('leaves OSV aliases untouched when Socket contributed nothing', async () => {
      mockOsvApi(
        [{ vulns: [{ id: 'MAL-2024-1', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'MAL-2024-1',
                  summary: 'Malicious code',
                  aliases: ['GHSA-xxxx-0001'],
                  database_specific: { severity: 'CRITICAL' },
                },
                {
                  id: 'GHSA-xxxx-0001',
                  summary: 'Malicious code',
                  aliases: ['MAL-2024-1'],
                  database_specific: { severity: 'CRITICAL' },
                },
              ],
            },
          ],
        ]),
      )
      mockSocketScan()

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(2)

      const mal = vulns.find(vuln => vuln.id === 'MAL-2024-1')!
      const ghsa = vulns.find(vuln => vuln.id === 'GHSA-xxxx-0001')!
      expect(mal.aliases).toEqual(['GHSA-xxxx-0001'])
      expect(ghsa.aliases).toEqual(['MAL-2024-1'])
      expect(mal).not.toHaveProperty('disputedAliases')
      expect(ghsa).not.toHaveProperty('disputedAliases')
    })

    it('never CVE-merges a finding into an entry with a different GHSA id', async () => {
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-aaaa-0001', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-aaaa-0001',
                  summary: 'Existing advisory',
                  aliases: ['CVE-2024-0001'],
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'GHSA-zzzz-0009',
                ghsaId: 'GHSA-zzzz-0009',
                cveId: 'CVE-2024-0001',
                summary: 'Different advisory sharing a CVE',
                severity: 'moderate' as const,
                url: 'https://github.com/advisories/GHSA-zzzz-0009',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      // a finding that names its own GHSA becomes its own entry rather than
      // being folded into a different advisory via a shared CVE
      expect(vulns).toHaveLength(2)
      expect(vulns.find(vuln => vuln.id === 'GHSA-zzzz-0009')!.sources).toEqual(['socket'])
      expect(vulns.find(vuln => vuln.id === 'GHSA-aaaa-0001')!.sources).toEqual(['osv'])
    })

    it('attaches a CVE-only finding to the entry its source explicitly paired with that CVE', async () => {
      // OSV's expanded alias groups list the CVE on both advisories; Socket
      // pairs it with B only, so the CVE-only finding must follow that pairing
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-aaaa-0001', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-aaaa-0001',
                  summary: 'Advisory A',
                  aliases: ['CVE-2026-0002'],
                  database_specific: { severity: 'HIGH' },
                },
                {
                  id: 'GHSA-bbbb-0002',
                  summary: 'Advisory B',
                  aliases: ['CVE-2026-0002'],
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )
      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'CVE-2026-0002',
                cveId: 'CVE-2026-0002',
                summary: 'CVE-only finding',
                severity: 'high' as const,
                url: 'https://nvd.nist.gov/vuln/detail/CVE-2026-0002',
                reachability: 'reachable' as const,
              },
              {
                id: 'GHSA-bbbb-0002',
                ghsaId: 'GHSA-bbbb-0002',
                cveId: 'CVE-2026-0002',
                summary: 'Advisory B (socket)',
                severity: 'high' as const,
                url: 'https://github.com/advisories/GHSA-bbbb-0002',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(2)
      const a = vulns.find(vuln => vuln.id === 'GHSA-aaaa-0001')!
      const b = vulns.find(vuln => vuln.id === 'GHSA-bbbb-0002')!
      expect(a.sources).toEqual(['osv'])
      expect(a.cveId).toBeUndefined()
      expect(a).not.toHaveProperty('reachability')
      expect(b.sources).toEqual(['osv', 'socket'])
      expect(b.cveId).toBe('CVE-2026-0002')
      expect(b.reachability).toBe('reachable')
    })

    it('keeps cross-database aliases between records of the same advisory when Socket contributes', async () => {
      mockOsvApi(
        [{ vulns: [{ id: 'MAL-2024-1', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'MAL-2024-1',
                  summary: 'Malicious code',
                  aliases: ['GHSA-xxxx-0001'],
                  database_specific: { severity: 'CRITICAL' },
                },
                {
                  id: 'GHSA-xxxx-0001',
                  summary: 'Malicious code',
                  aliases: ['MAL-2024-1'],
                  database_specific: { severity: 'CRITICAL' },
                },
              ],
            },
          ],
        ]),
      )
      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'SOCKET-unrelated',
                summary: 'Unrelated Socket finding',
                severity: 'low' as const,
                url: 'https://socket.dev/npm/package/root',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(3)
      const mal = vulns.find(vuln => vuln.id === 'MAL-2024-1')!
      const ghsa = vulns.find(vuln => vuln.id === 'GHSA-xxxx-0001')!
      expect(mal.aliases).toEqual(['GHSA-xxxx-0001'])
      expect(ghsa.aliases).toEqual(['MAL-2024-1'])
      expect(mal).not.toHaveProperty('disputedAliases')
      expect(ghsa).not.toHaveProperty('disputedAliases')
    })

    it('never GHSA-alias-merges a finding into an entry with a different GHSA id', async () => {
      // A's aliases are polluted with B's GHSA, but OSV returned no entry for B
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-aaaa-0001', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-aaaa-0001',
                  summary: 'Original advisory',
                  aliases: ['CVE-2021-0001', 'GHSA-bbbb-0002'],
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'GHSA-bbbb-0002',
                ghsaId: 'GHSA-bbbb-0002',
                summary: 'Fix-bypass advisory (socket)',
                severity: 'critical' as const,
                url: 'https://github.com/advisories/GHSA-bbbb-0002',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(2)
      expect(vulns.find(vuln => vuln.id === 'GHSA-bbbb-0002')).toMatchObject({
        summary: 'Fix-bypass advisory (socket)',
        severity: 'critical',
        sources: ['socket'],
      })
      expect(vulns.find(vuln => vuln.id === 'GHSA-aaaa-0001')!.sources).toEqual(['osv'])
      expect(result.totalCounts).toEqual({ total: 2, critical: 1, high: 1, moderate: 0, low: 0 })
    })

    it('still GHSA-alias-merges into a non-GHSA record that aliases the GHSA', async () => {
      mockOsvApi(
        [{ vulns: [{ id: 'MAL-2024-1', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'MAL-2024-1',
                  summary: 'Malicious code',
                  aliases: ['GHSA-xxxx-0001'],
                  database_specific: { severity: 'CRITICAL' },
                },
              ],
            },
          ],
        ]),
      )

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'GHSA-xxxx-0001',
                ghsaId: 'GHSA-xxxx-0001',
                summary: 'Malicious code (socket)',
                severity: 'critical' as const,
                url: 'https://github.com/advisories/GHSA-xxxx-0001',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(1)
      expect(vulns[0]).toMatchObject({ id: 'MAL-2024-1', sources: ['osv', 'socket'] })
    })

    it.each([
      ['as listed', false],
      ['reversed', true],
    ])(
      'keeps a second GHSA separate once a non-GHSA record is bound to another GHSA (%s)',
      async (_, reverse) => {
        // OSV's expanded alias group lists two distinct GHSAs on one MAL record;
        // nothing says which one it is, so the binding must not follow Socket's order
        mockOsvApi(
          [{ vulns: [{ id: 'MAL-2024-1', modified: '2024-01-01' }] }, { vulns: [] }],
          new Map([
            [
              'root@1.0.0',
              {
                vulns: [
                  {
                    id: 'MAL-2024-1',
                    summary: 'Malicious code',
                    aliases: ['GHSA-aaaa-0001', 'GHSA-bbbb-0002', 'CVE-2024-0001', 'CVE-2024-0002'],
                    database_specific: { severity: 'CRITICAL' },
                  },
                ],
              },
            ],
          ]),
        )
        mockSocketScan({
          status: 'ok',
          vulnerabilities: new Map([
            [
              'root@1.0.0',
              orderFindings(reverse, [
                {
                  id: 'GHSA-aaaa-0001',
                  ghsaId: 'GHSA-aaaa-0001',
                  cveId: 'CVE-2024-0001',
                  summary: 'Advisory A (socket)',
                  severity: 'critical' as const,
                  url: 'https://github.com/advisories/GHSA-aaaa-0001',
                },
                {
                  id: 'GHSA-bbbb-0002',
                  ghsaId: 'GHSA-bbbb-0002',
                  cveId: 'CVE-2024-0002',
                  summary: 'Advisory B (socket)',
                  severity: 'moderate' as const,
                  url: 'https://github.com/advisories/GHSA-bbbb-0002',
                },
              ]),
            ],
          ]),
        })

        const result = await analyzeDependencyTree('root', '1.0.0')
        const vulns = result.vulnerablePackages[0]!.vulnerabilities
        expect(vulns).toHaveLength(2)
        const mal = vulns.find(vuln => vuln.id === 'MAL-2024-1')!
        expect(mal).toMatchObject({ sources: ['osv', 'socket'], cveId: 'CVE-2024-0001' })
        expect(vulns.find(vuln => vuln.id === 'GHSA-bbbb-0002')).toMatchObject({
          summary: 'Advisory B (socket)',
          severity: 'moderate',
          sources: ['socket'],
          cveId: 'CVE-2024-0002',
        })
        // B's ids on the record bound to A are alias-group pollution
        expect(mal.aliases).toEqual(['GHSA-aaaa-0001', 'CVE-2024-0001'])
        expect(mal.disputedAliases).toEqual(['GHSA-bbbb-0002', 'CVE-2024-0002'])
        expect(result.totalCounts).toEqual({ total: 2, critical: 1, high: 0, moderate: 1, low: 0 })
      },
    )

    it('does not treat a CVE-only alias match as an explicit pairing', async () => {
      mockOsvApi(
        [{ vulns: [{ id: 'GHSA-aaaa-0001', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'GHSA-aaaa-0001',
                  summary: 'Advisory A',
                  aliases: ['CVE-2026-0002'],
                  database_specific: { severity: 'HIGH' },
                },
                {
                  id: 'GHSA-bbbb-0002',
                  summary: 'Advisory B',
                  aliases: ['CVE-2026-0002'],
                  database_specific: { severity: 'HIGH' },
                },
              ],
            },
          ],
        ]),
      )
      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'CVE-2026-0002',
                cveId: 'CVE-2026-0002',
                summary: 'CVE-only finding',
                severity: 'high' as const,
                url: 'https://nvd.nist.gov/vuln/detail/CVE-2026-0002',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(2)
      // Socket named neither GHSA, so neither may claim the CVE over the other
      for (const vuln of vulns) {
        expect(vuln.cveId).toBeUndefined()
        expect(vuln.aliases).toEqual(['CVE-2026-0002'])
        expect(vuln).not.toHaveProperty('disputedAliases')
      }
    })

    it('keeps a CVE alias on a cross-database record equivalent to its owner', async () => {
      mockOsvApi(
        [{ vulns: [{ id: 'MAL-2024-1', modified: '2024-01-01' }] }, { vulns: [] }],
        new Map([
          [
            'root@1.0.0',
            {
              vulns: [
                {
                  id: 'MAL-2024-1',
                  summary: 'Malicious code',
                  aliases: ['GHSA-xxxx-0001', 'CVE-2024-0005'],
                  database_specific: { severity: 'CRITICAL' },
                },
                {
                  id: 'GHSA-xxxx-0001',
                  summary: 'Malicious code',
                  aliases: ['MAL-2024-1', 'CVE-2024-0005'],
                  database_specific: { severity: 'CRITICAL' },
                },
              ],
            },
          ],
        ]),
      )
      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            [
              {
                id: 'GHSA-xxxx-0001',
                ghsaId: 'GHSA-xxxx-0001',
                cveId: 'CVE-2024-0005',
                summary: 'Malicious code (socket)',
                severity: 'critical' as const,
                url: 'https://github.com/advisories/GHSA-xxxx-0001',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(2)
      const mal = vulns.find(vuln => vuln.id === 'MAL-2024-1')!
      const ghsa = vulns.find(vuln => vuln.id === 'GHSA-xxxx-0001')!
      expect(ghsa.cveId).toBe('CVE-2024-0005')
      expect(mal.aliases).toEqual(['GHSA-xxxx-0001', 'CVE-2024-0005'])
      expect(ghsa.aliases).toEqual(['MAL-2024-1', 'CVE-2024-0005'])
      expect(mal).not.toHaveProperty('disputedAliases')
      expect(ghsa).not.toHaveProperty('disputedAliases')
    })

    describe('a GHSA alias outweighs a shared CVE', () => {
      const malVuln = {
        id: 'MAL-2024-1',
        summary: 'Malicious code',
        aliases: ['GHSA-aaaa-0001', 'CVE-2024-0001'],
        database_specific: { severity: 'HIGH' },
      }
      const ghsaTwin = {
        id: 'GHSA-aaaa-0001',
        summary: 'Malicious code',
        aliases: ['MAL-2024-1', 'CVE-2024-0001'],
        database_specific: { severity: 'HIGH' },
      }
      const socketA: SocketVulnerabilityFinding = {
        id: 'GHSA-aaaa-0001',
        ghsaId: 'GHSA-aaaa-0001',
        cveId: 'CVE-2024-0001',
        summary: 'Advisory A (socket)',
        severity: 'high',
        url: 'https://github.com/advisories/GHSA-aaaa-0001',
      }
      const socketB: SocketVulnerabilityFinding = {
        id: 'GHSA-bbbb-0002',
        ghsaId: 'GHSA-bbbb-0002',
        cveId: 'CVE-2024-0001',
        summary: 'Advisory B (socket)',
        severity: 'critical',
        url: 'https://github.com/advisories/GHSA-bbbb-0002',
      }

      async function analyze(osvVulns: (typeof malVuln)[], findings: SocketVulnerabilityFinding[]) {
        mockOsvApi(
          [{ vulns: [{ id: 'MAL-2024-1', modified: '2024-01-01' }] }, { vulns: [] }],
          new Map([['root@1.0.0', { vulns: osvVulns }]]),
        )
        mockSocketScan({
          status: 'ok',
          vulnerabilities: new Map([['root@1.0.0', findings]]),
        })
        const result = await analyzeDependencyTree('root', '1.0.0')
        return result.vulnerablePackages[0]!.vulnerabilities
      }

      it.each([
        ['listed first', [socketA, socketB]],
        ['listed second', [socketB, socketA]],
      ])(
        'binds a non-GHSA record to the GHSA it aliases when that GHSA is %s',
        async (_, findings) => {
          const vulns = await analyze([malVuln], findings)
          expect(vulns).toHaveLength(2)
          expect(vulns.find(vuln => vuln.id === 'MAL-2024-1')).toEqual(
            expect.objectContaining({
              summary: 'Malicious code',
              aliases: ['GHSA-aaaa-0001', 'CVE-2024-0001'],
              sources: ['osv', 'socket'],
            }),
          )
          expect(vulns.find(vuln => vuln.id === 'GHSA-bbbb-0002')).toMatchObject({
            summary: 'Advisory B (socket)',
            severity: 'critical',
            sources: ['socket'],
          })
          for (const vuln of vulns) expect(vuln).not.toHaveProperty('disputedAliases')
        },
      )

      it('keeps a distinct GHSA sharing the CVE out of a MAL/GHSA twin', async () => {
        const vulns = await analyze([malVuln, ghsaTwin], [socketB])
        expect(vulns.map(vuln => vuln.id).sort()).toEqual([
          'GHSA-aaaa-0001',
          'GHSA-bbbb-0002',
          'MAL-2024-1',
        ])
        const mal = vulns.find(vuln => vuln.id === 'MAL-2024-1')!
        const twin = vulns.find(vuln => vuln.id === 'GHSA-aaaa-0001')!
        expect(mal.sources).toEqual(['osv'])
        expect(mal.aliases).toContain('GHSA-aaaa-0001')
        expect(twin.aliases).toContain('MAL-2024-1')
        expect(vulns.find(vuln => vuln.id === 'GHSA-bbbb-0002')).toMatchObject({
          severity: 'critical',
          sources: ['socket'],
          cveId: 'CVE-2024-0001',
        })
      })

      it('treats a MAL/GHSA twin the same as the GHSA record alone', async () => {
        const control = await analyze([ghsaTwin], [socketB])
        const withMirror = await analyze([malVuln, ghsaTwin], [socketB])
        expect(withMirror.find(vuln => vuln.id === 'MAL-2024-1')).toMatchObject({
          aliases: ['GHSA-aaaa-0001'],
          sources: ['osv'],
        })
        expect(withMirror.filter(vuln => vuln.id !== 'MAL-2024-1')).toEqual(control)
      })
    })

    describe('identifiers learned while merging', () => {
      beforeEach(() => {
        mockOsvApi(
          [{ vulns: [{ id: 'GHSA-aaaa-0001', modified: '2024-01-01' }] }, { vulns: [] }],
          new Map([
            [
              'root@1.0.0',
              {
                vulns: [
                  {
                    id: 'GHSA-aaaa-0001',
                    summary: 'Advisory',
                    aliases: [],
                    database_specific: { severity: 'HIGH' },
                  },
                ],
              },
            ],
          ]),
        )
      })

      const ghsaAndCve = {
        id: 'GHSA-aaaa-0001',
        ghsaId: 'GHSA-aaaa-0001',
        cveId: 'CVE-2024-0003',
        summary: 'Advisory (socket)',
        severity: 'high' as const,
        url: 'https://github.com/advisories/GHSA-aaaa-0001',
      }
      const cveOnly = {
        id: 'CVE-2024-0003',
        cveId: 'CVE-2024-0003',
        summary: 'Advisory (socket, CVE only)',
        severity: 'high' as const,
        url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0003',
      }

      it('lets a later CVE-only finding match an entry whose CVE was learned from Socket', async () => {
        mockSocketScan({
          status: 'ok',
          vulnerabilities: new Map([['root@1.0.0', [ghsaAndCve, cveOnly]]]),
        })

        const result = await analyzeDependencyTree('root', '1.0.0')
        const vulns = result.vulnerablePackages[0]!.vulnerabilities
        expect(vulns).toHaveLength(1)
        expect(vulns[0]).toMatchObject({
          id: 'GHSA-aaaa-0001',
          cveId: 'CVE-2024-0003',
          aliases: ['CVE-2024-0003'],
          sources: ['osv', 'socket'],
        })
        expect(result.totalCounts.total).toBe(1)
      })

      it('does not depend on Socket listing the GHSA-bearing finding first', async () => {
        mockSocketScan({
          status: 'ok',
          vulnerabilities: new Map([['root@1.0.0', [cveOnly, ghsaAndCve]]]),
        })

        const result = await analyzeDependencyTree('root', '1.0.0')
        const vulns = result.vulnerablePackages[0]!.vulnerabilities
        expect(vulns).toHaveLength(1)
        expect(vulns[0]!.id).toBe('GHSA-aaaa-0001')
        expect(result.totalCounts.total).toBe(1)
      })
    })

    it.each([
      ['as listed', false],
      ['reversed', true],
    ])('merges duplicate Socket findings deterministically (%s)', async (_, reverse) => {
      mockOsvApi([{ vulns: [] }, { vulns: [] }])

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'root@1.0.0',
            orderFindings(reverse, [
              {
                id: 'GHSA-dupe-0001',
                ghsaId: 'GHSA-dupe-0001',
                summary: 'Duplicated advisory',
                severity: 'high' as const,
                reachability: 'reachable' as const,
                url: 'https://github.com/advisories/GHSA-dupe-0001',
              },
              {
                id: 'GHSA-dupe-0001',
                ghsaId: 'GHSA-dupe-0001',
                summary: 'Duplicated advisory (second alert)',
                severity: 'high' as const,
                reachability: 'unreachable' as const,
                url: 'https://socket.dev/npm/package/root/alerts/1.0.0',
              },
            ]),
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      const vulns = result.vulnerablePackages[0]!.vulnerabilities
      expect(vulns).toHaveLength(1)
      // 'reachable' must not be downgraded by the other 'unreachable' verdict
      expect(vulns[0]!.reachability).toBe('reachable')
      expect(vulns[0]).toMatchObject({
        summary: 'Duplicated advisory',
        url: 'https://github.com/advisories/GHSA-dupe-0001',
      })
    })

    it('ignores Socket findings for packages outside the resolved tree', async () => {
      mockOsvApi([{ vulns: [] }, { vulns: [] }])

      mockSocketScan({
        status: 'ok',
        vulnerabilities: new Map([
          [
            'unknown-pkg@9.9.9',
            [
              {
                id: 'GHSA-unknown-0001',
                summary: 'Not in tree',
                severity: 'high' as const,
                url: 'https://example.com',
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')
      expect(result.vulnerablePackages).toHaveLength(0)
    })

    it('builds supply-chain packages with depth and path from the tree', async () => {
      mockOsvApi([{ vulns: [] }, { vulns: [] }])

      mockSocketScan({
        status: 'ok',
        supplyChainAlerts: new Map([
          [
            'dep-a@2.0.0',
            [
              {
                type: 'installScripts' as const,
                severity: 'low' as const,
                url: 'https://socket.dev/npm/package/dep-a',
                sources: ['socket' as const],
              },
              {
                type: 'malware' as const,
                severity: 'critical' as const,
                url: 'https://socket.dev/npm/package/dep-a',
                sources: ['socket' as const],
              },
            ],
          ],
        ]),
      })

      const result = await analyzeDependencyTree('root', '1.0.0')

      expect(result.supplyChainPackages).toHaveLength(1)
      const pkg = result.supplyChainPackages[0]!
      expect(pkg).toMatchObject({ name: 'dep-a', version: '2.0.0', depth: 'direct' })
      // alerts sorted by severity (critical first)
      expect(pkg.alerts.map(alert => alert.type)).toEqual(['malware', 'installScripts'])
    })
  })
})
