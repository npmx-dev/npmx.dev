import type { LockfilePackage } from '~/utils/tools/lockfile'
import type { PackageJsonDependency } from '~/utils/tools/package-json'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { effectScope, shallowRef, type EffectScope } from 'vue'
import { DIRECT_DEPS_HEALTH_MAX } from '#shared/utils/constants'
import { useProjectTrees } from '~/composables/npm/useProjectTrees'

interface HealthRequest {
  body: { packages: { name: string; version: string }[] }
}

function dependency(name: string, packageId?: string): PackageJsonDependency {
  return {
    name,
    packageName: name,
    range: '^1.0.0',
    category: 'dependencies',
    nonRegistry: false,
    packageId,
  }
}

function locked(name: string, dependencies: string[] = [], nonRegistry = false): LockfilePackage {
  return { id: name, name, version: '1.0.0', nonRegistry, dependencies, peerDependencies: [] }
}

describe('useProjectTrees', () => {
  let scope: EffectScope
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    scope = effectScope()
    fetchMock = vi.fn(async (_url: string, { body }: HealthRequest) => ({
      packages: body.packages.map(pkg => ({
        ...pkg,
        size: 5,
        deprecated: null,
        vulnerabilities: [],
      })),
      failedQueries: 1,
    }))
    vi.stubGlobal('$fetch', fetchMock)
  })

  afterEach(() => {
    scope.stop()
    vi.unstubAllGlobals()
  })

  it('has the locked trees immediately and only asks for the health of registry packages', async () => {
    const packages = [locked('a', ['b', 'git']), locked('b'), locked('git', [], true)]
    const { trees, progress } = scope.run(() => useProjectTrees([dependency('a', 'a')], packages))!

    expect(trees.value.get('a')?.packages.map(pkg => pkg.name)).toEqual(['a', 'b', 'git'])
    expect(progress.value).toEqual({ total: 2, analyzed: 0, failed: 0, unchecked: 0 })

    await vi.waitFor(() => expect(progress.value.analyzed).toBe(2))
    expect(fetchMock.mock.calls.map(([, options]) => options.body.packages)).toEqual([
      [
        { name: 'a', version: '1.0.0' },
        { name: 'b', version: '1.0.0' },
      ],
    ])
    expect(trees.value.get('a')?.packages.map(pkg => pkg.size)).toEqual([5, 5, 0])
    expect(progress.value.unchecked).toBe(1)
  })

  it('counts the packages of a failed batch as unchecked and keeps the others', async () => {
    const names = Array.from({ length: DIRECT_DEPS_HEALTH_MAX + 1 }, (_, index) => `pkg-${index}`)
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    const { trees, progress } = scope.run(() =>
      useProjectTrees(
        names.map(name => dependency(name, name)),
        names.map(name => locked(name)),
      ),
    )!

    await vi.waitFor(() => expect(progress.value.analyzed).toBe(names.length))
    expect(progress.value.unchecked).toBe(DIRECT_DEPS_HEALTH_MAX + 1)
    expect(trees.value.get(names[0]!)?.packages[0]?.size).toBe(0)
    expect(trees.value.get(names.at(-1)!)?.packages[0]?.size).toBe(5)
  })

  it('starts over when another lockfile is selected', async () => {
    let resolveStale!: (result: unknown) => void
    fetchMock.mockImplementationOnce(() => new Promise(resolve => (resolveStale = resolve)))

    const dependencies = shallowRef([dependency('old', 'old')])
    const packages = shallowRef([locked('old')])
    const { trees, progress } = scope.run(() => useProjectTrees(dependencies, packages))!
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    dependencies.value = [dependency('new', 'new')]
    packages.value = [locked('new')]
    await vi.waitFor(() => expect(progress.value.analyzed).toBe(1))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0]![1].signal.aborted).toBe(true)

    resolveStale({ packages: [], failedQueries: 9 })
    await new Promise(resolve => setTimeout(resolve))
    expect([...trees.value.keys()]).toEqual(['new'])
    expect(progress.value).toEqual({ total: 1, analyzed: 1, failed: 0, unchecked: 1 })
  })
})
