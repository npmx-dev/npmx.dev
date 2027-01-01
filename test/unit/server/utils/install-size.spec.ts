import { describe, expect, it, vi } from 'vite-plus/test'

vi.mock('nitro/cache', () => ({ defineCachedFunction: (fn: Function) => fn }))
vi.stubGlobal('CACHE_MAX_AGE_ONE_HOUR', 3600)
vi.stubGlobal('CACHE_MAX_AGE_ONE_DAY', 86400)

const registry = 'https://registry.npmjs.org'
const rootUrl = registry + '/root/-/root-1.0.0.tgz'
const depUrl = registry + '/dep/-/dep-1.0.0.tgz'
vi.stubGlobal('NPM_REGISTRY', registry)
const resolveTree = vi.fn(() =>
  new Map([
    ['root@1.0.0', { name: 'root', version: '1.0.0', size: 30000000, tarballUrl: rootUrl }],
    ['dep@1.0.0', { name: 'dep', version: '1.0.0', size: 1000, tarballUrl: depUrl }],
  ]),
)
vi.stubGlobal('resolveDependencyTree', resolveTree)

const { calculateInstallSize } = await import('#server/utils/install-size')

describe('calculateInstallSize', () => {
  it('reports the archive size when platform filtering omits the root', async () => {
    const name = '@pnpm/exe.win32-x64'
    const version = '12.4.2'
    const tarball = `${registry}/${name}/-/exe.win32-x64-${version}.tgz`
    resolveTree.mockReturnValueOnce(new Map())
    vi.stubGlobal(
      'fetchNpmPackageAbbreviated',
      vi.fn().mockResolvedValue({
        versions: { [version]: { os: ['win32'], dist: { tarball, unpackedSize: 30000000 } } },
      }),
    )
    const fetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 206,
        headers: { 'Content-Range': 'bytes 0-0/19960000' },
      }),
    )
    vi.stubGlobal('fetch', fetch)

    expect(await calculateInstallSize(name, version)).toMatchObject({
      selfSize: 0,
      totalSize: 0,
      dependencyCount: 0,
      tarballSize: 19960000,
    })
    expect(fetch).toHaveBeenCalledWith(tarball, expect.anything())
  })

  it.each([
    { status: 206, range: 'bytes 0-0/19960000', length: '1', expected: 19960000 },
    { status: 200, length: '1234', expected: 1234 },
    { status: 206, range: 'bytes 0-0/*', length: '1', expected: undefined },
    { status: 200, expected: undefined },
    { status: 0, expected: undefined },
  ])('handles archive headers $status $range $length', async ({ status, range, length, expected }) => {
    const headers = new Headers()
    if (range) headers.set('Content-Range', range)
    if (length) headers.set('Content-Length', length)
    const cancel = vi.fn()
    const fetch = vi.fn()
    if (status) fetch.mockResolvedValue({ status, headers, body: { cancel } })
    else fetch.mockRejectedValue(new Error('request failed'))
    vi.stubGlobal('fetch', fetch)

    const result = await calculateInstallSize('root', '1.0.0')
    expect(result).toMatchObject({ selfSize: 30000000, totalSize: 30001000, dependencyCount: 1 })
    if (expected === undefined) expect(result).not.toHaveProperty('tarballSize')
    else expect(result).toHaveProperty('tarballSize', expected)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(rootUrl, {
      headers: { Range: 'bytes=0-0' },
      redirect: 'error',
      signal: expect.any(AbortSignal),
    })
    if (status) expect(cancel).toHaveBeenCalledOnce()
  })
})
