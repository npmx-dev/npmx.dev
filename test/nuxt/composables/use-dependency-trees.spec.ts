import type { PackageJsonDependency } from '~/utils/parse-package-json-deps'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { effectScope, shallowRef, type EffectScope } from 'vue'
import { useDependencyTrees } from '~/composables/npm/useDependencyTrees'

function dependency(name: string, range: string, nonRegistry = false): PackageJsonDependency {
  return { name, packageName: name, range, category: 'dependencies', nonRegistry }
}

describe('useDependencyTrees', () => {
  let scope: EffectScope
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    scope = effectScope()
    fetchMock = vi.fn(async (url: string) => ({ packages: [{ name: url }] }))
    vi.stubGlobal('$fetch', fetchMock)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: URL) =>
        Response.json(
          url.pathname
            .slice('/versions/'.length)
            .split('+')
            .map(name => ({
              name,
              distTags: { latest: '2.0.0', next: '3.0.0-rc.1' },
              versions: ['1.0.0', '1.2.0', '2.0.0', '3.0.0-rc.1'],
            })),
        ),
      ),
    )
  })

  afterEach(() => {
    scope.stop()
    vi.unstubAllGlobals()
  })

  it('fetches the tree of the version each range or tag resolves to', async () => {
    const deps = [
      dependency('a', '^1.0.0'),
      dependency('@scope/b', 'next'),
      dependency('local', 'workspace:*', true),
    ]
    const trees = scope.run(() => useDependencyTrees(deps))!

    await vi.waitFor(() => expect(trees.value.size).toBe(2))
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/registry/dependency-tree/a/v/1.2.0',
      '/api/registry/dependency-tree/@scope%2Fb/v/3.0.0-rc.1',
    ])
  })

  it('marks unresolvable and failing dependencies as null', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    const trees = scope.run(() =>
      useDependencyTrees([dependency('a', '^1.0.0'), dependency('b', '^9.0.0')]),
    )!

    await vi.waitFor(() => expect(trees.value.size).toBe(2))
    expect([...trees.value.values()]).toEqual([null, null])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('drops results of a replaced package.json', async () => {
    let resolveStale!: (tree: unknown) => void
    fetchMock.mockImplementationOnce(() => new Promise(resolve => (resolveStale = resolve)))

    const deps = shallowRef([dependency('old', '^1.0.0')])
    const trees = scope.run(() => useDependencyTrees(deps))!
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    deps.value = [dependency('new', '^1.0.0')]
    await vi.waitFor(() => expect(trees.value.has('new')).toBe(true))
    resolveStale({ packages: [{ name: 'old' }] })
    await new Promise(resolve => setTimeout(resolve))

    expect([...trees.value.keys()]).toEqual(['new'])
  })
})
