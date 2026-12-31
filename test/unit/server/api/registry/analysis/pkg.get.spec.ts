import type { PackageAnalysisResponse } from '#server/api/registry/analysis/[...pkg].get'
import { H3 } from 'nitro/h3'
import { FetchError } from 'ofetch'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import analysisHandler from '#server/api/registry/analysis/[...pkg].get'
import { parsePackageParams } from '#server/utils/parse-package-params'

const { fetchPackage, getVersions, fetchManifest } = vi.hoisted(() => ({
  fetchPackage: vi.fn(),
  getVersions: vi.fn(),
  fetchManifest: vi.fn(),
}))

vi.mock('#server/utils/file-tree', () => ({ fetchPackageWithTypesAndFiles: fetchPackage }))
vi.mock('fast-npm-meta', () => ({ getLatestVersionBatch: getVersions }))
vi.mock('ofetch', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  $fetch: fetchManifest,
}))
vi.stubGlobal('parsePackageParams', parsePackageParams)

// Use a different package per case so repeated requests exercise Nitro's real handler cache.
const app = new H3().get('/api/registry/analysis/**:pkg', analysisHandler)

async function analyze(pkg: string) {
  const response = await app.request(`/api/registry/analysis/${pkg}`)
  expect(response.status).toBe(200)
  const data: PackageAnalysisResponse = await response.json()
  return { data, cacheControl: response.headers.get('cache-control') }
}

function sourceError(statusCode: number) {
  const error = new FetchError('Could not fetch declaration source')
  error.statusCode = statusCode
  return error
}

afterAll(() => vi.unstubAllGlobals())

describe('original package in registry analysis', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    fetchPackage.mockResolvedValue({ pkg: { types: 'index.d.ts' } })
    getVersions.mockImplementation((names: string[]) =>
      names.map(name =>
        name.includes('create-')
          ? { name, status: 404, error: 'not found' }
          : { name, version: '1.0.0' },
      ),
    )
  })

  it('caches the verified original for encoded scoped declarations', async () => {
    fetchManifest.mockResolvedValue({ name: '@types/scope__pkg' })
    const path = '@types%2Fscope__pkg/v/2.0.0'

    const { data, cacheControl } = await analyze(path)
    expect(data.originalPackageName).toBe('@scope/pkg')
    expect(cacheControl).toContain('s-maxage=86400')
    expect((await analyze(path)).data.originalPackageName).toBe('@scope/pkg')
    expect(fetchManifest).toHaveBeenCalledTimes(1)
  })

  it('keeps the cached create package association for an ordinary package', async () => {
    fetchPackage.mockResolvedValue({ pkg: { maintainers: [{ name: 'owner' }] } })
    getVersions.mockResolvedValue([{ name: 'create-foo', version: '1.0.0' }])
    fetchManifest.mockResolvedValue({ maintainers: [{ name: 'owner' }] })

    const { data, cacheControl } = await analyze('foo')
    expect(data.createPackage?.packageName).toBe('create-foo')
    expect(data.originalPackageName).toBeUndefined()
    expect(cacheControl).toContain('s-maxage=86400')
    expect((await analyze('foo')).data.createPackage).toEqual(data.createPackage)
    expect(fetchManifest).toHaveBeenCalledTimes(1)
  })

  it('does not link a missing package or request its declaration source', async () => {
    getVersions.mockImplementation((names: string[]) =>
      names.map(name => ({ name, status: 404, error: 'not found' })),
    )

    const { data, cacheControl } = await analyze('@types/missing')
    expect(data.originalPackageName).toBeUndefined()
    expect(cacheControl).toContain('s-maxage=86400')
    expect(fetchManifest).not.toHaveBeenCalled()
  })

  it('does not look up a non-npm declaration', async () => {
    fetchPackage.mockResolvedValue({ pkg: { nonNpm: true } })

    const { data, cacheControl } = await analyze('@types/non-npm')
    expect(data.originalPackageName).toBeUndefined()
    expect(cacheControl).toContain('s-maxage=86400')
    expect(fetchManifest).not.toHaveBeenCalled()
  })

  it.each(['node', 'absent'])('caches a confirmed negative for @types/%s', async name => {
    const pkg = `@types/${name}`
    if (name === 'node') fetchManifest.mockResolvedValue({ name: pkg, nonNpm: 'conflict' })
    else fetchManifest.mockRejectedValue(sourceError(404))

    const { data, cacheControl } = await analyze(pkg)
    expect(data.originalPackageName).toBeUndefined()
    expect(cacheControl).toContain('s-maxage=86400')
    expect((await analyze(pkg)).data.originalPackageName).toBeUndefined()
    expect(fetchManifest).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['timeout', new Error('Timed out')],
    ['rate-limit', sourceError(429)],
    ['outage', sourceError(503)],
  ] as const)(
    'rechecks after a source %s without losing the rest of the analysis',
    async (name, error) => {
      const pkg = `@types/${name}`
      fetchManifest.mockRejectedValueOnce(error).mockResolvedValue({ name: pkg })

      const degraded = await analyze(pkg)
      expect(degraded.data.originalPackageName).toBeUndefined()
      expect(degraded.data.types).toEqual({ kind: 'included' })
      expect(degraded.cacheControl).toBe('no-store')

      const recovered = await analyze(pkg)
      expect(recovered.data.originalPackageName).toBe(name)
      expect(recovered.cacheControl).toContain('s-maxage=86400')
      expect((await analyze(pkg)).data.originalPackageName).toBe(name)
      expect(fetchManifest).toHaveBeenCalledTimes(2)
    },
  )

  it('does not trust a manifest for a different declaration package', async () => {
    fetchManifest.mockResolvedValue({ name: '@types/other' })

    const { data, cacheControl } = await analyze('@types/wrong-manifest')
    expect(data.originalPackageName).toBeUndefined()
    expect(cacheControl).toBe('no-store')
  })

  it.each([
    ['mismatched', { name: 'other', version: '1.0.0' }],
    ['unavailable', { name: 'unavailable', error: 'service unavailable', status: 503 }],
  ] as const)('does not cache a %s registry target', async (name, target) => {
    getVersions.mockResolvedValueOnce([undefined, undefined, target])
    const { data, cacheControl } = await analyze(`@types/${name}`)
    expect(data.originalPackageName).toBeUndefined()
    expect(cacheControl).toBe('no-store')
    expect(fetchManifest).not.toHaveBeenCalled()
  })

  it('links stubs that depend on the original package even without a source entry', async () => {
    fetchPackage.mockResolvedValue({ pkg: { dependencies: { stub: '*' } } })

    expect((await analyze('@types/stub')).data.originalPackageName).toBe('stub')
    expect(fetchManifest).not.toHaveBeenCalled()
  })
})
