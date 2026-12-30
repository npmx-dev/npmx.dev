import type { H3Event } from 'nitro/h3'
import type { PackageAnalysisResponse } from '#server/api/registry/analysis/[...pkg].get'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import analysisHandler from '#server/api/registry/analysis/[...pkg].get'
import { parsePackageParams } from '#server/utils/parse-package-params'

let packageName: string
const { fetchPackage, getVersions, fetchManifest } = vi.hoisted(() => ({
  fetchPackage: vi.fn(),
  getVersions: vi.fn(),
  fetchManifest: vi.fn(),
}))

vi.mock('nitro/cache', () => ({ defineCachedHandler: (fn: Function) => fn }))
vi.mock('nitro/h3', () => ({ getRouterParam: () => packageName }))
vi.mock('#server/utils/file-tree', () => ({ fetchPackageWithTypesAndFiles: fetchPackage }))
vi.mock('fast-npm-meta', () => ({ getLatestVersionBatch: getVersions }))
vi.mock('ofetch', () => ({ $fetch: fetchManifest }))
vi.stubGlobal('parsePackageParams', parsePackageParams)

const handler = analysisHandler as unknown as (event: H3Event) => Promise<PackageAnalysisResponse>
const event = {} as H3Event

afterAll(() => vi.unstubAllGlobals())

describe('original package in registry analysis', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    packageName = '@types/foo'
    fetchPackage.mockResolvedValue({ pkg: { types: 'index.d.ts' } })
    getVersions.mockImplementation((names: string[]) =>
      names.map(name =>
        name.includes('create-') ? { name, error: 'not found' } : { name, version: '1.0.0' },
      ),
    )
  })

  it('links declarations to the published scoped package', async () => {
    packageName = '@types/scope__pkg'
    fetchManifest.mockResolvedValue({ name: packageName })

    expect((await handler(event)).originalPackageName).toBe('@scope/pkg')
  })

  it('keeps the create package association for an ordinary package', async () => {
    packageName = 'foo'
    fetchPackage.mockResolvedValue({ pkg: { maintainers: [{ name: 'owner' }] } })
    getVersions.mockResolvedValue([{ name: 'create-foo', version: '1.0.0' }])
    fetchManifest.mockResolvedValue({ maintainers: [{ name: 'owner' }] })

    const result = await handler(event)
    expect(result.createPackage?.packageName).toBe('create-foo')
    expect(result.originalPackageName).toBeUndefined()
    expect(fetchManifest).toHaveBeenCalledTimes(1)
  })

  it('does not link a missing package or request its declaration source', async () => {
    getVersions.mockImplementation((names: string[]) =>
      names.map(name => ({ name, error: 'not found' })),
    )

    expect((await handler(event)).originalPackageName).toBeUndefined()
    expect(fetchManifest).not.toHaveBeenCalled()
  })

  it('does not look up a non-npm declaration', async () => {
    fetchPackage.mockResolvedValue({ pkg: { nonNpm: true } })

    expect((await handler(event)).originalPackageName).toBeUndefined()
    expect(fetchManifest).not.toHaveBeenCalled()
  })

  it('rejects a same-name npm package when DefinitelyTyped marks a conflict', async () => {
    packageName = '@types/node'
    fetchManifest.mockResolvedValue({ name: packageName, nonNpm: 'conflict' })

    expect((await handler(event)).originalPackageName).toBeUndefined()
  })

  it('keeps the types badge when the declaration source is unavailable', async () => {
    fetchManifest.mockRejectedValue(new Error('Unavailable'))

    const result = await handler(event)
    expect(result.originalPackageName).toBeUndefined()
    expect(result.types).toEqual({ kind: 'included' })
  })

  it('links stubs that depend on the original package even without a source entry', async () => {
    fetchPackage.mockResolvedValue({ pkg: { dependencies: { foo: '*' } } })

    expect((await handler(event)).originalPackageName).toBe('foo')
    expect(fetchManifest).not.toHaveBeenCalled()
  })
})
