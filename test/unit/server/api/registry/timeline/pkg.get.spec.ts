import type { Packument, PackumentVersion } from '#shared/types/npm-registry'
import { createError, type H3Event } from 'h3'
import { describe, expect, it, vi, beforeEach, afterAll } from 'vite-plus/test'

const fetchNpmPackageMock = vi.fn()
const fetchPackageWithTypesAndFilesMock = vi.fn()
vi.stubGlobal('fetchNpmPackage', fetchNpmPackageMock)
vi.stubGlobal('fetchPackageWithTypesAndFiles', fetchPackageWithTypesAndFilesMock)
vi.stubGlobal('defineCachedEventHandler', (fn: Function) => fn)
vi.stubGlobal('CACHE_MAX_AGE_FIVE_MINUTES', 300)

const handleApiErrorMock = vi.fn(
  (_error: unknown, fallback: { statusCode: number; message: string }) => {
    throw createError(fallback)
  },
) as unknown as typeof handleApiError
vi.stubGlobal('handleApiError', handleApiErrorMock)

let routerParam: string | undefined
let queryParams: Record<string, string | number> = {}

vi.stubGlobal('getRouterParam', (_event: unknown, _name: string) => routerParam)
vi.stubGlobal('getQuery', () => queryParams)
vi.stubGlobal('createError', createError)

const handler = (await import('#server/api/registry/timeline/[...pkg].get')).default

function makePackument(opts: {
  versions: Record<string, Partial<PackumentVersion>>
  time: Record<string, string>
  distTags?: Record<string, string>
}): Packument {
  return {
    'dist-tags': opts.distTags ?? {},
    'versions': Object.fromEntries(
      Object.entries(opts.versions).map(([v, data]) => [v, { version: v, ...data }]),
    ),
    'time': opts.time,
  } as Packument
}

const fakeEvent = {} as H3Event

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('timeline API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    routerParam = undefined
    queryParams = {}
  })

  it('throws 404 when package name param is missing', async () => {
    routerParam = undefined
    await expect(handler(fakeEvent)).rejects.toMatchObject({
      statusCode: 404,
    })
  })

  it('throws 400 for invalid URI encoding', async () => {
    routerParam = '%E0%A4%A'
    await expect(handler(fakeEvent)).rejects.toMatchObject({
      statusCode: 400,
    })
  })

  it('returns paginated versions sorted newest-first', async () => {
    routerParam = 'my-pkg'
    queryParams = { offset: 0, limit: 10 }

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': { license: 'MIT' },
          '2.0.0': { license: 'ISC' },
          '3.0.0': { license: 'MIT' },
        },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          '2.0.0': '2024-06-01T00:00:00Z',
          '3.0.0': '2025-01-01T00:00:00Z',
        },
        distTags: { latest: '3.0.0' },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.total).toBe(3)
    expect(result.versions).toHaveLength(3)
    // newest first
    expect(result.versions[0]!.version).toBe('3.0.0')
    expect(result.versions[1]!.version).toBe('2.0.0')
    expect(result.versions[2]!.version).toBe('1.0.0')
  })

  it('sorts by semver (highest first, including pre-releases) when sort=semver', async () => {
    routerParam = 'my-pkg'
    queryParams = { offset: 0, limit: 10, sort: 'semver' }

    // Publish-time order deliberately differs from semver order: 1.9.0 was
    // published most recently (a back-port), and a pre-release sits between
    // 2.0.0 and 1.9.0 semantically.
    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.9.0': {},
          '2.0.0-beta.1': {},
          '2.0.0': {},
        },
        time: {
          '2.0.0-beta.1': '2024-01-01T00:00:00Z',
          '2.0.0': '2024-06-01T00:00:00Z',
          '1.9.0': '2025-01-01T00:00:00Z',
        },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.versions.map(v => v.version)).toEqual(['2.0.0', '2.0.0-beta.1', '1.9.0'])
  })

  it('applies offset and limit correctly', async () => {
    routerParam = 'my-pkg'
    queryParams = { offset: 1, limit: 1 }

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': {},
          '2.0.0': {},
          '3.0.0': {},
        },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          '2.0.0': '2024-06-01T00:00:00Z',
          '3.0.0': '2025-01-01T00:00:00Z',
        },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.total).toBe(3)
    expect(result.versions).toHaveLength(1)
    // sorted newest first: 3.0.0, 2.0.0, 1.0.0 → offset 1 = 2.0.0
    expect(result.versions[0]!.version).toBe('2.0.0')
    expect(result.offset).toBe(1)
  })

  it('returns the page-aligned slice containing the anchor version for around=', async () => {
    routerParam = 'my-pkg'
    queryParams = { around: '1.0.3', limit: 10, sort: 'semver' }

    const versions: Record<string, {}> = {}
    const time: Record<string, string> = {}
    for (let i = 1; i <= 30; i++) {
      const v = `1.0.${i}`
      versions[v] = {}
      time[v] = new Date(2024, 0, i).toISOString()
    }

    fetchNpmPackageMock.mockResolvedValue(makePackument({ versions, time }))

    const result = await handler(fakeEvent)
    // semver descending: 1.0.30 … 1.0.1 → 1.0.3 is at index 27 → page 2 (offset 20)
    expect(result.offset).toBe(20)
    expect(result.versions.map(v => v.version)).toContain('1.0.3')
    expect(result.versions).toHaveLength(10)
    expect(result.versions[0]!.version).toBe('1.0.10')
    expect(result.total).toBe(30)
  })

  it('around= takes precedence over offset', async () => {
    routerParam = 'my-pkg'
    queryParams = { around: '1.0.0', offset: 2, limit: 1 }

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: { '1.0.0': {}, '2.0.0': {} },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          '2.0.0': '2024-06-01T00:00:00Z',
        },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.offset).toBe(1)
    expect(result.versions.map(v => v.version)).toEqual(['1.0.0'])
  })

  it('falls back to the first page when the around version is unknown', async () => {
    routerParam = 'my-pkg'
    queryParams = { around: '9.9.9', limit: 1 }

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: { '1.0.0': {}, '2.0.0': {} },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          '2.0.0': '2024-06-01T00:00:00Z',
        },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.offset).toBe(0)
    expect(result.versions.map(v => v.version)).toEqual(['2.0.0'])
  })

  it('defaults offset to 0 and limit to 25', async () => {
    routerParam = 'my-pkg'
    queryParams = {}

    const versions: Record<string, {}> = {}
    const time: Record<string, string> = {}
    for (let i = 1; i <= 30; i++) {
      const v = `1.0.${i}`
      versions[v] = {}
      time[v] = new Date(2024, 0, i).toISOString()
    }

    fetchNpmPackageMock.mockResolvedValue(makePackument({ versions, time }))

    const result = await handler(fakeEvent)
    expect(result.total).toBe(30)
    expect(result.versions).toHaveLength(25)
  })

  it('clamps limit to max 100', async () => {
    routerParam = 'my-pkg'
    queryParams = { limit: 999 }

    const versions: Record<string, {}> = {}
    const time: Record<string, string> = {}
    for (let i = 1; i <= 150; i++) {
      const v = `1.0.${i}`
      versions[v] = {}
      time[v] = new Date(2024, 0, (i % 28) + 1, i % 24).toISOString()
    }

    fetchNpmPackageMock.mockResolvedValue(makePackument({ versions, time }))

    const result = await handler(fakeEvent)
    expect(result.versions).toHaveLength(100)
  })

  it('excludes pre-releases when stable-only=true', async () => {
    routerParam = 'my-pkg'
    queryParams = { 'stable-only': 'true', 'sort': 'semver' }

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': {},
          '2.0.0-beta.1': {},
          '2.0.0': {},
          '2.1.0-rc.0': {},
        },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          '2.0.0-beta.1': '2024-02-01T00:00:00Z',
          '2.0.0': '2024-03-01T00:00:00Z',
          '2.1.0-rc.0': '2024-04-01T00:00:00Z',
        },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.versions.map(v => v.version)).toEqual(['2.0.0', '1.0.0'])
    expect(result.total).toBe(2)
  })

  it('extracts license string from object format', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': { license: { type: 'Apache-2.0' } as never },
        },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.versions[0]!.license).toBe('Apache-2.0')
  })

  it('includes tags for versions with dist-tags', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': {},
          '2.0.0-beta.1': {},
        },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          '2.0.0-beta.1': '2024-06-01T00:00:00Z',
        },
        distTags: { latest: '1.0.0', next: '2.0.0-beta.1' },
      }),
    )

    const result = await handler(fakeEvent)
    const latest = result.versions.find((v: any) => v.version === '1.0.0')
    const next = result.versions.find((v: any) => v.version === '2.0.0-beta.1')
    expect(latest?.tags).toEqual(['latest'])
    expect(next?.tags).toEqual(['next'])
  })

  it('includes module type when present', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': { type: 'module' },
        },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.versions[0]!.type).toBe('module')
  })

  it('sets hasTypes when version has types field', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': { types: './index.d.ts' },
        },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.versions[0]!.hasTypes).toBe(true)
  })

  it('sets hasTypes for consecutive versions with declaration files', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': {
            types: './dist/index.d.ts',
          },
          '2.0.0': {
            main: './dist/index.mjs',
          },
          '3.0.0': {
            main: './dist/index.mjs',
          },
        },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          '2.0.0': '2025-01-01T00:00:00Z',
          '3.0.0': '2026-01-01T00:00:00Z',
        },
      }),
    )

    fetchPackageWithTypesAndFilesMock.mockImplementation(
      async (packageName: string, version: string) => ({
        pkg: {
          name: packageName,
          version,
          main: './dist/index.mjs',
        },
        files: new Set(['dist/index.mjs', 'dist/index.d.mts']),
      }),
    )

    const result = await handler(fakeEvent)

    expect(fetchPackageWithTypesAndFilesMock).toHaveBeenCalledWith('my-pkg', '2.0.0')
    expect(fetchPackageWithTypesAndFilesMock).toHaveBeenCalledWith('my-pkg', '3.0.0')
    expect(result.versions).toHaveLength(3)
    expect(result.versions[0]?.hasTypes).toBe(true)
    expect(result.versions[1]?.hasTypes).toBe(true)
    expect(result.versions[2]?.hasTypes).toBe(true)
  })

  it('keeps hasTypes unset when declarations are removed', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': { types: './dist/index.d.ts' },
          '2.0.0': { main: './dist/index.mjs' },
        },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          '2.0.0': '2025-01-01T00:00:00Z',
        },
      }),
    )

    fetchPackageWithTypesAndFilesMock.mockResolvedValue({
      pkg: {
        name: 'my-pkg',
        version: '2.0.0',
        main: './dist/index.mjs',
      },
      files: new Set(['dist/index.mjs']),
    })

    const result = await handler(fakeEvent)

    expect(result.versions).toHaveLength(2)
    expect(result.versions[0]?.hasTypes).toBeUndefined()
    expect(result.versions[1]?.hasTypes).toBe(true)
  })

  it.each([
    [{ preinstall: 'node check.js' }, true],
    [{ install: 'node install.js' }, true],
    [{ postinstall: 'node setup.js' }, true],
    [{ install: 'node install.js', postinstall: 'node setup.js' }, true],
    [{ prepare: 'node prepare.js', build: 'vite build' }, undefined],
    [{ install: '' }, undefined],
  ] as const)('returns only install script presence for %o', async (scripts, expected) => {
    routerParam = 'my-pkg'
    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: { '1.0.0': { scripts } },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
      }),
    )

    const result = await handler(fakeEvent)
    const version = result.versions[0]
    expect(version?.hasInstallScripts).toBe(expected)
    expect(version).not.toHaveProperty('scripts')
    expect(version).not.toHaveProperty('installScripts')
  })

  it('sets hasTrustedPublisher when trustedPublisher is true', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': { _npmUser: { trustedPublisher: true, name: 'bob' } },
        },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.versions[0]!.hasTrustedPublisher).toBe(true)
  })

  it('sets hasProvenance when attestations exist', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': {
            dist: {
              shasum: 'abc123',
              tarball: 'https://registry.npmjs.org/my-pkg/-/my-pkg-1.0.0.tgz',
              signatures: [],
              attestations: {
                url: 'https://example.com',
                provenance: {
                  predicateType: 'https://npmx.dev/provenance/v9.99',
                },
              },
            },
          },
        },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.versions[0]!.hasProvenance).toBe(true)
  })

  it('omits optional fields when not present', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': {},
        },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
      }),
    )

    const result = await handler(fakeEvent)
    const v = result.versions[0]!
    expect(v.license).toBeUndefined()
    expect(v.type).toBeUndefined()
    expect(v.hasTypes).toBeUndefined()
    expect(v.hasInstallScripts).toBeUndefined()
    expect(v.hasTrustedPublisher).toBeUndefined()
    expect(v.hasProvenance).toBeUndefined()
    expect(v.tags).toEqual([])
  })

  it('skips versions without a time entry', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: {
          '1.0.0': {},
          '2.0.0': {},
        },
        time: {
          '1.0.0': '2024-01-01T00:00:00Z',
          // no time for 2.0.0
        },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.total).toBe(1)
    expect(result.versions[0]!.version).toBe('1.0.0')
  })

  it('decodes scoped package names', async () => {
    routerParam = '%40scope%2Fmy-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: { '1.0.0': {} },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
      }),
    )

    await handler(fakeEvent)
    expect(fetchNpmPackageMock).toHaveBeenCalledWith('@scope/my-pkg')
  })

  it('calls handleApiError when fetchNpmPackage throws', async () => {
    routerParam = 'my-pkg'
    const error = new Error('upstream failure')
    fetchNpmPackageMock.mockRejectedValue(error)

    await expect(handler(fakeEvent)).rejects.toThrow('Failed to fetch timeline for my-pkg')
    expect(handleApiErrorMock).toHaveBeenCalledWith(error, {
      statusCode: 502,
      message: 'Failed to fetch timeline for my-pkg',
    })
  })

  it('supports multiple tags on the same version', async () => {
    routerParam = 'my-pkg'

    fetchNpmPackageMock.mockResolvedValue(
      makePackument({
        versions: { '1.0.0': {} },
        time: { '1.0.0': '2024-01-01T00:00:00Z' },
        distTags: { latest: '1.0.0', stable: '1.0.0' },
      }),
    )

    const result = await handler(fakeEvent)
    expect(result.versions[0]!.tags).toEqual(expect.arrayContaining(['latest', 'stable']))
    expect(result.versions[0]!.tags).toHaveLength(2)
  })
})
