import type { ResolvedPackage } from '#server/utils/dependency-resolver'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

vi.mock('nitro/cache', () => ({ defineCachedFunction: (fn: Function) => fn }))
vi.stubGlobal('CACHE_MAX_AGE_ONE_HOUR', 3600)
vi.stubGlobal('CACHE_MAX_AGE_ONE_DAY', 86400)

const resolveDependencyTreeMock =
  vi.fn<(name: string, version: string) => Promise<Map<string, ResolvedPackage>>>()
vi.stubGlobal('resolveDependencyTree', resolveDependencyTreeMock)
vi.mock('#server/utils/dependency-resolver', () => ({
  resolveDependencyTree: resolveDependencyTreeMock,
}))

const { calculateInstallSize } = await import('#server/utils/install-size')

const makeTree = (...packages: [name: string, version: string, size: number][]) =>
  new Map(
    packages.map(([name, version, size]) => [
      `${name}@${version}`,
      { name, version, size, tarballUrl: '', optional: false },
    ]),
  )

describe('calculateInstallSize', () => {
  beforeEach(() => {
    resolveDependencyTreeMock.mockReset()
  })

  it.each(['2.0.0-rc.1', 'next'])('separates the package from its dependencies for %s', async v => {
    resolveDependencyTreeMock.mockResolvedValue(
      makeTree(['pkg', '2.0.0-rc.1', 100], ['small', '1.0.0', 10], ['pkg', '1.0.0', 50]),
    )

    const result = await calculateInstallSize('pkg', v)

    expect(result).toMatchObject({
      package: 'pkg',
      version: '2.0.0-rc.1',
      selfSize: 100,
      totalSize: 160,
      dependencyCount: 2,
    })
    expect(result.dependencies.map(dep => `${dep.name}@${dep.version}`)).toEqual([
      'pkg@1.0.0',
      'small@1.0.0',
    ])
  })

  it('returns an empty result when the package cannot be resolved', async () => {
    resolveDependencyTreeMock.mockResolvedValue(new Map())

    expect(await calculateInstallSize('pkg', 'missing')).toEqual({
      package: 'pkg',
      version: 'missing',
      selfSize: 0,
      totalSize: 0,
      dependencyCount: 0,
      dependencies: [],
    })
  })
})
