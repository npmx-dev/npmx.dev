import type { PackageComparisonData } from '~/composables/usePackageComparison'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

interface FetchOptions {
  baseURL?: string
  query?: Record<string, unknown>
}

interface PackumentFixture {
  'name'?: string
  'dist-tags'?: Record<string, string>
  'time'?: Record<string, string>
  'license'?: string
  'repository'?: { type?: string; url?: string } | string
  'versions'?: Record<string, Record<string, unknown>>
}

/**
 * Emulates the `/api/registry/packument` route for these tests: given the full
 * packument a test wants the registry to hold, produce the trimmed response the
 * compare composable consumes — the resolved version's full manifest as
 * `requestedVersion`, plus the package-level metadata.
 */
function trimmedPackument(pkg: PackumentFixture, version?: unknown) {
  const distTags = pkg['dist-tags'] ?? {}
  const requested = typeof version === 'string' ? version : null
  const resolved = requested
    ? (distTags[requested] ?? (pkg.versions?.[requested] ? requested : null))
    : (distTags.latest ?? null)
  const versionData = resolved ? (pkg.versions?.[resolved] ?? null) : null
  return {
    'name': pkg.name,
    'dist-tags': distTags,
    'time': pkg['time'] ?? {},
    'license': pkg.license,
    'repository': pkg.repository,
    'requestedVersion': versionData ? { ...versionData, version: resolved } : null,
  }
}

/**
 * Helper to test usePackageComparison by wrapping it in a component.
 * This is required because the composable uses useI18n which must be
 * called inside a Vue component's setup function.
 */
async function usePackageComparisonInComponent(packageNames: string[]) {
  // Create refs to capture the composable's return values
  const capturedPackagesData = ref<(PackageComparisonData | null)[]>([]) as Ref<
    (PackageComparisonData | null)[]
  >
  const capturedStatus = ref<'idle' | 'pending' | 'success' | 'error'>('idle') as Ref<
    'idle' | 'pending' | 'success' | 'error'
  >
  let capturedGetFacetValues: (facet: ComparisonFacet) => (FacetValue | null)[]

  const WrapperComponent = defineComponent({
    setup() {
      const { packagesData, status, getFacetValues } = usePackageComparison(packageNames)

      // Sync values to captured refs
      watchEffect(() => {
        capturedPackagesData.value = [...packagesData.value]
        capturedStatus.value = status.value
      })
      capturedGetFacetValues = getFacetValues

      return () => h('div')
    },
  })

  await mountSuspended(WrapperComponent)

  return {
    packagesData: capturedPackagesData,
    status: capturedStatus,
    getFacetValues: (facet: ComparisonFacet) => capturedGetFacetValues(facet),
  }
}

/**
 * Same as usePackageComparisonInComponent, but takes a reactive list of package
 * specs so a test can change it and trigger a refetch, and also exposes the
 * per-column loading state.
 */
async function useReactivePackageComparison(packageNames: Ref<string[]>) {
  let capturedPackagesData: Ref<(PackageComparisonData | null)[]>
  let capturedStatus: Ref<'idle' | 'pending' | 'success' | 'error'>
  let capturedIsColumnLoading: (index: number) => boolean
  let capturedIsFacetLoading: (facet: ComparisonFacet) => boolean

  const WrapperComponent = defineComponent({
    setup() {
      const { packagesData, status, isColumnLoading, isFacetLoading } =
        usePackageComparison(packageNames)
      capturedPackagesData = packagesData as Ref<(PackageComparisonData | null)[]>
      capturedStatus = status as Ref<'idle' | 'pending' | 'success' | 'error'>
      capturedIsColumnLoading = isColumnLoading
      capturedIsFacetLoading = isFacetLoading

      return () => h('div')
    },
  })

  await mountSuspended(WrapperComponent)

  return {
    packagesData: capturedPackagesData!,
    status: capturedStatus!,
    isColumnLoading: (index: number) => capturedIsColumnLoading(index),
    isFacetLoading: (facet: ComparisonFacet) => capturedIsFacetLoading(facet),
  }
}

function packumentFor(name: string) {
  return trimmedPackument({
    'name': name,
    'dist-tags': { latest: '1.0.0' },
    'versions': {
      '1.0.0': { dist: { unpackedSize: 1000 } },
    },
  })
}

function installSizeCalls(fetchMock: ReturnType<typeof vi.fn>) {
  return fetchMock.mock.calls
    .map(call => String(call[0]))
    .filter(url => url.startsWith('/api/registry/install-size/'))
    .map(url => decodeURIComponent(url.split('/api/registry/install-size/')[1]!.split('/v/')[0]!))
}

/** A promise the test can resolve by hand to hold a request open. */
function createGate() {
  let open!: () => void
  const promise = new Promise<void>(resolve => {
    open = resolve
  })
  return { promise, open }
}

function loadedNames(data: (PackageComparisonData | null)[]) {
  return data.map(pkg => pkg?.package.name ?? null)
}
function stubVulnerabilities(name: string, vulnerabilities: () => Promise<unknown>) {
  vi.stubGlobal(
    '$fetch',
    vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
      const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
      if (fullUrl.startsWith('/api/registry/packument/')) {
        return Promise.resolve(
          trimmedPackument(
            {
              'name': name,
              'dist-tags': { latest: '1.0.0' },
              'versions': {
                '1.0.0': { dependencies: { dep: '^1.0.0' }, dist: { unpackedSize: 1000 } },
              },
            },
            options?.query?.version,
          ),
        )
      }
      if (fullUrl.startsWith('/api/registry/vulnerabilities/')) {
        return vulnerabilities()
      }
      return Promise.resolve(null)
    }),
  )
}

function vulnerabilityResult(
  name: string,
  totalPackages: number,
  failedQueries: number,
  totalCounts = { total: 0, critical: 0, high: 0, moderate: 0, low: 0 },
) {
  return {
    package: name,
    version: '1.0.0',
    vulnerablePackages: [],
    deprecatedPackages: [],
    totalPackages,
    failedQueries,
    totalCounts,
  }
}

describe('usePackageComparison', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('lastUpdated facet', () => {
    it('uses version-specific publish date, not time.modified', async () => {
      const registryData = {
        'name': 'test-package',
        'dist-tags': { latest: '2.0.0' },
        'time': {
          // This is the WRONG value - updated by metadata changes
          'modified': '2024-12-01T00:00:00.000Z',
          // This is the CORRECT value - actual publish date
          '2.0.0': '2024-06-15T00:00:00.000Z',
        },
        'license': 'MIT',
        'versions': {
          '2.0.0': { dist: { unpackedSize: 15000 } },
        },
      }
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(trimmedPackument(registryData, options?.query?.version))
          }
          return Promise.resolve(null)
        }),
      )

      const { packagesData, status, getFacetValues } = await usePackageComparisonInComponent([
        'test-package',
      ])

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      expect(packagesData.value[0]).not.toBeNull()

      const values = getFacetValues('lastUpdated')
      expect(values).toHaveLength(1)
      expect(values[0]).not.toBeNull()

      // Should use version-specific timestamp, NOT time.modified
      expect(values[0]!.display).toBe('2024-06-15T00:00:00.000Z')
      expect(values[0]!.raw).toBe(Date.parse('2024-06-15T00:00:00.000Z'))
    })

    it('stores version-specific time in metadata', async () => {
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': 'test-package',
                  'dist-tags': { latest: '1.0.0' },
                  'time': {
                    'modified': '2025-01-01T00:00:00.000Z',
                    '1.0.0': '2023-03-20T00:00:00.000Z',
                  },
                  'license': 'MIT',
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 10000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          return Promise.resolve(null)
        }),
      )

      const { packagesData, status } = await usePackageComparisonInComponent(['test-package'])

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      const metadata = packagesData.value[0]?.metadata
      expect(metadata?.lastUpdated).toBe('2023-03-20T00:00:00.000Z')
      expect(metadata?.lastUpdated).not.toBe('2025-01-01T00:00:00.000Z')
    })
  })

  describe('staleness detection', () => {
    it('marks packages not published in 2+ years as stale', async () => {
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': 'old-package',
                  'dist-tags': { latest: '1.0.0' },
                  'time': {
                    '1.0.0': '2020-01-01T00:00:00.000Z', // More than 2 years ago
                  },
                  'license': 'MIT',
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 5000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          return Promise.resolve(null)
        }),
      )

      const { status, getFacetValues } = await usePackageComparisonInComponent(['old-package'])

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      const values = getFacetValues('lastUpdated')
      expect(values[0]?.status).toBe('warning')
    })

    it('marks recently published packages as neutral', async () => {
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': 'fresh-package',
                  'dist-tags': { latest: '1.0.0' },
                  'time': {
                    '1.0.0': new Date().toISOString(), // Today
                  },
                  'license': 'MIT',
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 5000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          return Promise.resolve(null)
        }),
      )

      const { status, getFacetValues } = await usePackageComparisonInComponent(['fresh-package'])

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      const values = getFacetValues('lastUpdated')
      expect(values[0]?.status).toBe('neutral')
    })
  })

  describe('repository metadata', () => {
    it('fetches stars, forks, and issues when repository has forge metadata', async () => {
      const pkgName = 'github-pkg'
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': pkgName,
                  'dist-tags': { latest: '1.0.0' },
                  'repository': { type: 'git', url: 'https://github.com/owner/repo' },
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 1000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          if (fullUrl.includes('ungh.cc/repos/owner/repo')) {
            return Promise.resolve({ repo: { stars: 1500, forks: 100 } })
          }
          if (fullUrl.includes('/api/repo/github/owner/repo/issues')) {
            return Promise.resolve({ issues: 50 })
          }
          return Promise.resolve(null)
        }),
      )

      const { status, getFacetValues } = await usePackageComparisonInComponent([pkgName])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      const stars = getFacetValues('stars')[0]
      const forks = getFacetValues('forks')[0]
      const issues = getFacetValues('issues')[0]

      expect(stars).toMatchObject({ raw: 1500, status: 'neutral' })
      expect(forks).toMatchObject({ raw: 100, status: 'neutral' })
      expect(issues).toMatchObject({ raw: 50, status: 'neutral' })
    })

    it('returns null for missing or non-numeric repository metrics', async () => {
      const pkgName = 'missing-metrics-pkg'
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': pkgName,
                  'dist-tags': { latest: '1.0.0' },
                  'repository': { type: 'git', url: 'https://github.com/owner/repo' },
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 1000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          if (fullUrl.includes('ungh.cc/repos/owner/repo')) {
            // Return malformed data (stars missing)
            return Promise.resolve({ repo: {} })
          }
          if (fullUrl.includes('/api/repo/github/owner/repo/issues')) {
            // Return non-numeric data
            return Promise.resolve({ issues: 'not-a-number' })
          }
          return Promise.resolve(null)
        }),
      )

      const { status, getFacetValues } = await usePackageComparisonInComponent([pkgName])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      expect(getFacetValues('stars')[0]).toBeNull()
      expect(getFacetValues('forks')[0]).toBeNull()
      expect(getFacetValues('issues')[0]).toBeNull()
    })

    it('fetches stars, forks, and issue counts for non-github repositories', async () => {
      const pkgName = 'gitlab-pkg'
      const fetchMock = vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
        const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
        if (fullUrl.startsWith('/api/registry/packument/')) {
          return Promise.resolve(
            trimmedPackument(
              {
                'name': pkgName,
                'dist-tags': { latest: '1.0.0' },
                'repository': { type: 'git', url: 'https://gitlab.com/owner/repo' },
                'versions': {
                  '1.0.0': { dist: { unpackedSize: 1000 } },
                },
              },
              options?.query?.version,
            ),
          )
        }
        if (fullUrl.includes('gitlab.com/api/v4/projects/owner%2Frepo')) {
          return Promise.resolve({
            id: 1,
            path_with_namespace: 'owner/repo',
            web_url: 'https://gitlab.com/owner/repo',
            default_branch: 'main',
            star_count: 300,
            forks_count: 25,
          })
        }
        if (fullUrl.includes('/api/repo/gitlab/owner/repo/issues')) {
          return Promise.resolve({ issues: 42 })
        }
        return Promise.resolve(null)
      })
      vi.stubGlobal('$fetch', fetchMock)

      const { status, getFacetValues } = await usePackageComparisonInComponent([pkgName])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('ungh.cc'))
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/repo/gitlab/owner/repo/issues?host=gitlab.com'),
      )

      expect(getFacetValues('stars')[0]).toMatchObject({ raw: 300, status: 'neutral' })
      expect(getFacetValues('forks')[0]).toMatchObject({ raw: 25, status: 'neutral' })
      expect(getFacetValues('issues')[0]).toMatchObject({ raw: 42, status: 'neutral' })
    })

    it('skips the issues route for a repository ref with no owner', async () => {
      const pkgName = 'radicle-pkg'
      const fetchMock = vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
        const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
        if (fullUrl.startsWith('/api/registry/packument/')) {
          return Promise.resolve(
            trimmedPackument(
              {
                'name': pkgName,
                'dist-tags': { latest: '1.0.0' },
                'repository': { type: 'git', url: 'https://radicle.at/rad:z6Mkabc' },
                'versions': {
                  '1.0.0': { dist: { unpackedSize: 1000 } },
                },
              },
              options?.query?.version,
            ),
          )
        }
        return Promise.resolve(null)
      })
      vi.stubGlobal('$fetch', fetchMock)

      const { status, getFacetValues } = await usePackageComparisonInComponent([pkgName])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      const requestedUrls = fetchMock.mock.calls.map(([url]) => url as string)
      expect(requestedUrls.some(url => url.includes('/api/repo/'))).toBe(false)
      expect(
        requestedUrls.some(url => url.includes('seed.radicle.at/api/v1/projects/rad:z6Mkabc')),
      ).toBe(true)
      expect(getFacetValues('issues')[0]).toBeNull()
    })
  })

  describe('custom version', () => {
    it('fetches version-specific data when a version is pinned in the spec', async () => {
      const requestedUrls: string[] = []
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          requestedUrls.push(fullUrl)
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': 'test-package',
                  'dist-tags': { latest: '2.0.0' },
                  'time': {
                    'modified': '2025-01-01T00:00:00.000Z',
                    '1.0.0': '2022-03-20T00:00:00.000Z',
                    '2.0.0': '2025-01-01T00:00:00.000Z',
                  },
                  'license': 'MIT',
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 10000 } },
                    '2.0.0': { dist: { unpackedSize: 20000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          if (fullUrl.includes('/api/registry/install-size/')) {
            return Promise.resolve({ selfSize: 1, totalSize: 2, dependencyCount: 3 })
          }
          return Promise.resolve(null)
        }),
      )

      const { packagesData, status, getFacetValues } = await usePackageComparisonInComponent([
        'test-package@1.0.0',
      ])

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      // Uses the pinned version, not the latest dist-tag
      expect(packagesData.value[0]?.package.version).toBe('1.0.0')

      // Version-specific metadata and size
      expect(packagesData.value[0]?.metadata?.lastUpdated).toBe('2022-03-20T00:00:00.000Z')
      expect(getFacetValues('packageSize')[0]?.raw).toBe(10000)

      // Version-aware endpoints are hit with the /v/<version> segment
      expect(requestedUrls).toContainEqual(
        expect.stringContaining('/api/registry/analysis/test-package/v/1.0.0'),
      )
      expect(requestedUrls).toContainEqual(
        expect.stringContaining('/api/registry/vulnerabilities/test-package/v/1.0.0'),
      )
      await vi.waitFor(() => {
        expect(requestedUrls).toContainEqual(
          expect.stringContaining('/api/registry/install-size/test-package/v/1.0.0'),
        )
      })
    })

    it('fetches latest-version data under /v/<version> when no version is requested', async () => {
      const requestedUrls: string[] = []
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          requestedUrls.push(fullUrl)
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': 'test-package',
                  'dist-tags': { latest: '2.0.0' },
                  'time': {
                    '1.0.0': '2022-03-20T00:00:00.000Z',
                    '2.0.0': '2025-01-01T00:00:00.000Z',
                  },
                  'license': 'MIT',
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 10000 } },
                    '2.0.0': { dist: { unpackedSize: 20000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          if (fullUrl.includes('/api/registry/install-size/')) {
            return Promise.resolve({ selfSize: 1, totalSize: 2, dependencyCount: 3 })
          }
          return Promise.resolve(null)
        }),
      )

      const { status } = await usePackageComparisonInComponent(['test-package'])

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      // Unversioned URLs are cached by name, so a new release would show stale data
      expect(requestedUrls).toContainEqual(
        expect.stringContaining('/api/registry/analysis/test-package/v/2.0.0'),
      )
      expect(requestedUrls).toContainEqual(
        expect.stringContaining('/api/registry/vulnerabilities/test-package/v/2.0.0'),
      )
      await vi.waitFor(() => {
        expect(requestedUrls).toContainEqual(
          expect.stringContaining('/api/registry/install-size/test-package/v/2.0.0'),
        )
      })
    })

    it('resolves a dist-tag spec to its concrete version', async () => {
      const requestedUrls: string[] = []
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          requestedUrls.push(fullUrl)
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': 'test-package',
                  'dist-tags': { latest: '1.0.0', next: '2.0.0-beta.1' },
                  'time': {
                    '1.0.0': '2024-01-01T00:00:00.000Z',
                    '2.0.0-beta.1': '2025-01-01T00:00:00.000Z',
                  },
                  'license': 'MIT',
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 10000 } },
                    '2.0.0-beta.1': { dist: { unpackedSize: 20000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          return Promise.resolve(null)
        }),
      )

      const { packagesData, status } = await usePackageComparisonInComponent(['test-package@next'])

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      expect(packagesData.value[0]?.package.version).toBe('2.0.0-beta.1')
      expect(requestedUrls).toContainEqual(
        expect.stringContaining('/api/registry/analysis/test-package/v/2.0.0-beta.1'),
      )
    })

    it('returns null when the pinned version cannot be resolved', async () => {
      const requestedUrls: string[] = []
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          requestedUrls.push(fullUrl)
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': 'test-package',
                  'dist-tags': { latest: '1.0.0' },
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 10000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          return Promise.resolve(null)
        }),
      )

      const { packagesData, status } = await usePackageComparisonInComponent(['test-package@9.9.9'])

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      expect(packagesData.value[0]).toBeNull()
      // No install size request for a package that could not be resolved
      expect(requestedUrls.some(url => url.includes('/api/registry/install-size/'))).toBe(false)
    })
  })

  describe('vulnerabilities facet', () => {
    it('treats a failed vulnerabilities fetch as unknown', async () => {
      stubVulnerabilities('vulns-fetch-failed', () => Promise.reject(new Error('boom')))

      const { packagesData, status, getFacetValues } = await usePackageComparisonInComponent([
        'vulns-fetch-failed',
      ])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      // a dropped package would also have no vulnerabilities, so pin that it's still there
      expect(packagesData.value[0]?.package.name).toBe('vulns-fetch-failed')
      expect(packagesData.value[0]?.vulnerabilities).toBeUndefined()
      expect(getFacetValues('vulnerabilities')[0]).toBeNull()
    })

    it('treats a scan where every query failed as unknown', async () => {
      stubVulnerabilities('vulns-all-failed', () =>
        Promise.resolve(vulnerabilityResult('vulns-all-failed', 3, 3)),
      )

      const { packagesData, status, getFacetValues } = await usePackageComparisonInComponent([
        'vulns-all-failed',
      ])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      expect(packagesData.value[0]?.package.name).toBe('vulns-all-failed')
      expect(packagesData.value[0]?.vulnerabilities).toBeUndefined()
      expect(getFacetValues('vulnerabilities')[0]).toBeNull()
    })

    it('maps the counts of a partially failed scan', async () => {
      stubVulnerabilities('vulns-partial', () =>
        Promise.resolve(
          vulnerabilityResult('vulns-partial', 3, 1, {
            total: 3,
            critical: 1,
            high: 2,
            moderate: 0,
            low: 0,
          }),
        ),
      )

      const { packagesData, status, getFacetValues } = await usePackageComparisonInComponent([
        'vulns-partial',
      ])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      expect(packagesData.value[0]?.vulnerabilities).toEqual({
        count: 3,
        severity: { critical: 1, high: 2, moderate: 0, low: 0 },
      })
      expect(getFacetValues('vulnerabilities')[0]).toMatchObject({ raw: 3, status: 'bad' })
    })

    it('maps a clean scan to zero vulnerabilities', async () => {
      stubVulnerabilities('vulns-clean', () =>
        Promise.resolve(vulnerabilityResult('vulns-clean', 3, 0)),
      )

      const { packagesData, status, getFacetValues } = await usePackageComparisonInComponent([
        'vulns-clean',
      ])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      expect(packagesData.value[0]?.vulnerabilities).toEqual({
        count: 0,
        severity: { critical: 0, high: 0, moderate: 0, low: 0 },
      })
      expect(getFacetValues('vulnerabilities')[0]).toMatchObject({ raw: 0, status: 'good' })
    })
  })

  describe('createdAt facet', () => {
    it('displays the creation date without status', async () => {
      const createdDate = '2020-01-01T00:00:00.000Z'
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation((url: string, options?: FetchOptions) => {
          const fullUrl = options?.baseURL ? `${options.baseURL}${url}` : url
          if (fullUrl.startsWith('/api/registry/packument/')) {
            return Promise.resolve(
              trimmedPackument(
                {
                  'name': 'test-package',
                  'dist-tags': { latest: '1.0.0' },
                  'time': {
                    'created': createdDate,
                    '1.0.0': createdDate,
                  },
                  'versions': {
                    '1.0.0': { dist: { unpackedSize: 1000 } },
                  },
                },
                options?.query?.version,
              ),
            )
          }
          return Promise.resolve(null)
        }),
      )

      const { status, getFacetValues } = await usePackageComparisonInComponent(['test-package'])
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })

      const value = getFacetValues('createdAt')[0]
      expect(value).toMatchObject({
        raw: createdDate,
        display: createdDate,
        type: 'date',
      })
      expect(value?.status).toBeUndefined()
    })
  })

  describe('incremental column updates', () => {
    it('publishes a fast package while a slow package is still pending', async () => {
      const slowGate = createGate()
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation(async (url: string) => {
          if (url.startsWith('/api/registry/packument/')) {
            const name = decodeURIComponent(url.split('/api/registry/packument/')[1]!)
            if (name === 'slow-pkg') await slowGate.promise
            return packumentFor(name)
          }
          return null
        }),
      )

      const packages = ref(['fast-pkg', 'slow-pkg'])
      const { packagesData, status, isColumnLoading } = await useReactivePackageComparison(packages)

      await vi.waitFor(() => {
        expect(loadedNames(packagesData.value)).toEqual(['fast-pkg', null])
      })
      expect(status.value).toBe('pending')
      expect(isColumnLoading(0)).toBe(false)
      expect(isColumnLoading(1)).toBe(true)

      slowGate.open()
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })
      expect(loadedNames(packagesData.value)).toEqual(['fast-pkg', 'slow-pkg'])
      expect(isColumnLoading(1)).toBe(false)
    })

    it('keeps publishing other packages when one package fails', async () => {
      const slowGate = createGate()
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation(async (url: string) => {
          if (url.startsWith('/api/registry/packument/')) {
            const name = decodeURIComponent(url.split('/api/registry/packument/')[1]!)
            if (name === 'broken-pkg') throw new Error('registry unavailable')
            if (name === 'slow-pkg') await slowGate.promise
            return packumentFor(name)
          }
          return null
        }),
      )

      const packages = ref(['fast-pkg', 'broken-pkg', 'slow-pkg'])
      const { packagesData, status, isColumnLoading } = await useReactivePackageComparison(packages)

      await vi.waitFor(() => {
        expect(loadedNames(packagesData.value)).toEqual(['fast-pkg', null, null])
      })
      expect(status.value).toBe('pending')
      expect(isColumnLoading(1)).toBe(false)
      expect(isColumnLoading(2)).toBe(true)

      slowGate.open()
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })
      expect(loadedNames(packagesData.value)).toEqual(['fast-pkg', null, 'slow-pkg'])
    })

    it('publishes a newly added fast package while another new package is still pending', async () => {
      const slowGate = createGate()
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation(async (url: string) => {
          if (url.startsWith('/api/registry/packument/')) {
            const name = decodeURIComponent(url.split('/api/registry/packument/')[1]!)
            if (name === 'slow-pkg') await slowGate.promise
            return packumentFor(name)
          }
          return null
        }),
      )

      const packages = ref(['fast-pkg'])
      const { packagesData, status, isColumnLoading } = await useReactivePackageComparison(packages)

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })
      expect(loadedNames(packagesData.value)).toEqual(['fast-pkg'])

      // Refetch with a second fast package and a slow package added
      packages.value = ['fast-pkg', 'second-fast-pkg', 'slow-pkg']
      await vi.waitFor(() => {
        expect(loadedNames(packagesData.value)).toEqual(['fast-pkg', 'second-fast-pkg', null])
      })
      expect(status.value).toBe('pending')
      expect(isColumnLoading(1)).toBe(false)
      expect(isColumnLoading(2)).toBe(true)

      slowGate.open()
      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })
      expect(loadedNames(packagesData.value)).toEqual(['fast-pkg', 'second-fast-pkg', 'slow-pkg'])
      expect(isColumnLoading(2)).toBe(false)
    })
  })

  describe('deferred install size requests', () => {
    const installSizeResponse = { selfSize: 10, totalSize: 20, dependencyCount: 3 }

    it('starts install size requests for loaded packages without waiting for a removed pending package', async () => {
      const bGate = createGate()
      const fetchMock = vi.fn().mockImplementation(async (url: string) => {
        if (url.startsWith('/api/registry/packument/')) {
          const name = decodeURIComponent(url.split('/api/registry/packument/')[1]!)
          if (name === 'pkg-b') await bGate.promise
          return packumentFor(name)
        }
        if (url.startsWith('/api/registry/install-size/')) {
          return installSizeResponse
        }
        return null
      })
      vi.stubGlobal('$fetch', fetchMock)

      const packages = ref(['pkg-a', 'pkg-b', 'pkg-c'])
      const { packagesData } = await useReactivePackageComparison(packages)

      await vi.waitFor(() => {
        expect(loadedNames(packagesData.value)).toEqual(['pkg-a', null, 'pkg-c'])
      })

      // Remove B while its first pass is still pending
      packages.value = ['pkg-a', 'pkg-c']

      // A and C should get their install size requests while B is still pending
      await vi.waitFor(() => {
        expect(installSizeCalls(fetchMock)).toEqual(expect.arrayContaining(['pkg-a', 'pkg-c']))
      })
      await vi.waitFor(() => {
        expect(packagesData.value[0]?.installSize).toEqual(installSizeResponse)
        expect(packagesData.value[1]?.installSize).toEqual(installSizeResponse)
      })

      bGate.open()
      await vi.waitFor(() => {
        expect(loadedNames(packagesData.value)).toEqual(['pkg-a', 'pkg-c'])
      })
    })

    it('keeps deferred facets loading when a column appears before a slow sibling settles', async () => {
      const slowGate = createGate()
      const installSizeGate = createGate()
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation(async (url: string) => {
          if (url.startsWith('/api/registry/packument/')) {
            const name = decodeURIComponent(url.split('/api/registry/packument/')[1]!)
            if (name === 'slow-pkg') await slowGate.promise
            return packumentFor(name)
          }
          if (url.startsWith('/api/registry/install-size/')) {
            await installSizeGate.promise
            return installSizeResponse
          }
          return null
        }),
      )

      const packages = ref(['fast-pkg', 'slow-pkg'])
      const { packagesData, isColumnLoading, isFacetLoading } =
        await useReactivePackageComparison(packages)

      await vi.waitFor(() => {
        expect(loadedNames(packagesData.value)).toEqual(['fast-pkg', null])
      })
      expect(isColumnLoading(0)).toBe(false)
      // The fast column's install size and total dependencies are still on
      // their way, so those cells should show a spinner rather than "-"
      expect(isFacetLoading('installSize')).toBe(true)
      expect(isFacetLoading('totalDependencies')).toBe(true)

      slowGate.open()
      installSizeGate.open()
      await vi.waitFor(() => {
        expect(packagesData.value[1]?.installSize).toEqual(installSizeResponse)
      })
      expect(isFacetLoading('installSize')).toBe(false)
    })

    it('keeps deferred facets loading after a loaded column gets its install size while a sibling is pending', async () => {
      const slowGate = createGate()
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation(async (url: string) => {
          if (url.startsWith('/api/registry/packument/')) {
            const name = decodeURIComponent(url.split('/api/registry/packument/')[1]!)
            if (name === 'slow-pkg') await slowGate.promise
            return packumentFor(name)
          }
          if (url.startsWith('/api/registry/install-size/')) {
            return installSizeResponse
          }
          return null
        }),
      )

      const packages = ref(['fast-pkg', 'slow-pkg'])
      const { packagesData, isFacetLoading } = await useReactivePackageComparison(packages)

      await vi.waitFor(() => {
        expect(packagesData.value[0]?.installSize).toEqual(installSizeResponse)
      })
      // The slow column is still pending, so the facet must not flip to loaded
      // and back to loading when it appears
      expect(isFacetLoading('installSize')).toBe(true)
      expect(isFacetLoading('totalDependencies')).toBe(true)

      slowGate.open()
      await vi.waitFor(() => {
        expect(packagesData.value[1]?.installSize).toEqual(installSizeResponse)
      })
      expect(isFacetLoading('installSize')).toBe(false)
    })

    it('does not report deferred facets as loading once every install size request settles', async () => {
      vi.stubGlobal(
        '$fetch',
        vi.fn().mockImplementation(async (url: string) => {
          if (url.startsWith('/api/registry/packument/')) {
            const name = decodeURIComponent(url.split('/api/registry/packument/')[1]!)
            return packumentFor(name)
          }
          if (url.startsWith('/api/registry/install-size/')) {
            throw new Error('install size unavailable')
          }
          return null
        }),
      )

      const packages = ref(['pkg-a', 'pkg-b'])
      const { status, isFacetLoading } = await useReactivePackageComparison(packages)

      await vi.waitFor(() => {
        expect(status.value).toBe('success')
      })
      await vi.waitFor(() => {
        expect(isFacetLoading('installSize')).toBe(false)
      })
    })
  })
})
