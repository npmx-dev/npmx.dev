import { afterAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createError, type H3Event } from 'h3'
import { handleApiError } from '#server/utils/error-handler'
import { buildFileTreeSlice, clearFileTreeCache, fetchFileTree } from '#server/utils/file-tree'
import { parsePackageParams } from '#server/utils/parse-package-params'
import { MAX_DIRECTORY_PATH_LENGTH, MAX_DIRECTORY_PATH_SEGMENTS } from '#shared/schemas/package'
import type { JsDelivrFileNode, JsDelivrPackageResponse } from '#shared/types'

const upstreamFetchMock = vi.fn()
const setHeaderMock = vi.fn()

vi.stubGlobal('fetch', upstreamFetchMock)
vi.stubGlobal('fetchFileTree', fetchFileTree)
vi.stubGlobal('buildFileTreeSlice', buildFileTreeSlice)
vi.stubGlobal('parsePackageParams', parsePackageParams)
vi.stubGlobal('handleApiError', handleApiError)
vi.stubGlobal('createError', createError)
vi.stubGlobal('setHeader', setHeaderMock)
vi.stubGlobal('ERROR_FILE_LIST_FETCH_FAILED', 'Failed to fetch file list')
vi.stubGlobal('defineEventHandler', (fn: Function) => fn)

let routerParam: string | undefined
let queryParams: Record<string, unknown> = {}

vi.stubGlobal('getRouterParam', () => routerParam)
vi.stubGlobal('getQuery', () => queryParams)

const handler = (await import('#server/api/registry/files/[...pkg].get')).default
const fakeEvent = {} as H3Event

function makeLargeJsDelivrResponse(): JsDelivrPackageResponse {
  const manyFiles: JsDelivrFileNode[] = Array.from({ length: 120 }, (_, i) => ({
    type: 'file',
    name: `file-${i}.js`,
    hash: `hash-${i}`,
    size: 10,
  }))

  return {
    type: 'npm',
    name: 'big-pkg',
    version: '1.0.0',
    default: '/index.js',
    files: [
      { type: 'file', name: 'index.js', hash: 'root-hash', size: 100 },
      {
        type: 'directory',
        name: 'lib',
        files: [
          { type: 'directory', name: 'aws', files: manyFiles },
          {
            type: 'directory',
            name: 'other',
            files: [{ type: 'file', name: 'a.js', hash: 'a-hash', size: 5 }],
          },
        ],
      },
    ],
  }
}

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('files API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearFileTreeCache()
    routerParam = 'big-pkg/v/1.0.0'
    queryParams = {}
    upstreamFetchMock.mockResolvedValue({
      ok: true,
      json: async () => makeLargeJsDelivrResponse(),
    })
  })

  it('returns only the root level without hash or path and sets CDN-cached revalidating Cache-Control', async () => {
    const result = await handler(fakeEvent)

    expect(result).toEqual({
      package: 'big-pkg',
      version: '1.0.0',
      default: '/index.js',
      tree: [
        { name: 'lib', type: 'directory', size: 1205 },
        { name: 'index.js', type: 'file', size: 100 },
      ],
    })
    expect(setHeaderMock).toHaveBeenCalledWith(
      fakeEvent,
      'Cache-Control',
      'public, max-age=0, s-maxage=31536000, stale-while-revalidate=31536000',
    )
  })

  it.each(['latest', '2', '2.0'])(
    'uses the short CDN TTL for non-exact version %s',
    async version => {
      routerParam = `big-pkg/v/${version}`

      await handler(fakeEvent)

      expect(setHeaderMock).toHaveBeenCalledWith(
        fakeEvent,
        'Cache-Control',
        'public, max-age=0, s-maxage=300',
      )
    },
  )

  it('returns only immediate children for a dir query, stripping trailing slashes', async () => {
    queryParams = { dir: 'lib/' }

    const result = await handler(fakeEvent)

    expect(result).toEqual({
      package: 'big-pkg',
      version: '1.0.0',
      default: '/index.js',
      tree: [
        { name: 'aws', type: 'directory', size: 1200 },
        { name: 'other', type: 'directory', size: 5 },
      ],
    })
  })

  it.each(['/', '///'])('treats dir %s as the root listing', async dir => {
    queryParams = { dir }

    expect(await handler(fakeEvent)).toEqual({
      package: 'big-pkg',
      version: '1.0.0',
      default: '/index.js',
      tree: [
        { name: 'lib', type: 'directory', size: 1205 },
        { name: 'index.js', type: 'file', size: 100 },
      ],
    })
  })

  it('returns an ancestor-expanded tree for an expand query', async () => {
    queryParams = { expand: 'lib/other' }

    const result = await handler(fakeEvent)

    expect(result).toEqual({
      package: 'big-pkg',
      version: '1.0.0',
      default: '/index.js',
      tree: [
        {
          name: 'lib',
          type: 'directory',
          size: 1205,
          children: [
            { name: 'aws', type: 'directory', size: 1200 },
            {
              name: 'other',
              type: 'directory',
              size: 5,
              children: [{ name: 'a.js', type: 'file', size: 5 }],
            },
          ],
        },
        { name: 'index.js', type: 'file', size: 100 },
      ],
    })
  })

  it('reuses a single upstream jsDelivr fetch across multiple directory slices', async () => {
    queryParams = {}
    await handler(fakeEvent)

    queryParams = { dir: 'lib' }
    await handler(fakeEvent)

    queryParams = { dir: 'lib/aws' }
    await handler(fakeEvent)

    queryParams = { expand: 'lib/other' }
    await handler(fakeEvent)

    expect(upstreamFetchMock).toHaveBeenCalledTimes(1)
  })

  it('throws 404 with Cache-Control: no-cache when the directory does not exist or is a file', async () => {
    queryParams = { dir: 'nonexistent' }
    await expect(handler(fakeEvent)).rejects.toMatchObject({ statusCode: 404 })
    expect(setHeaderMock).toHaveBeenLastCalledWith(fakeEvent, 'Cache-Control', 'no-cache')

    queryParams = { expand: 'index.js' }
    await expect(handler(fakeEvent)).rejects.toMatchObject({ statusCode: 404 })
    expect(setHeaderMock).toHaveBeenLastCalledWith(fakeEvent, 'Cache-Control', 'no-cache')
  })

  it('sets Cache-Control: no-cache on upstream 502 errors', async () => {
    upstreamFetchMock.mockResolvedValue({ ok: false, status: 500 })

    await expect(handler(fakeEvent)).rejects.toMatchObject({ statusCode: 502 })
    expect(setHeaderMock).toHaveBeenLastCalledWith(fakeEvent, 'Cache-Control', 'no-cache')
  })

  it('rejects invalid, oversized, and over-deep paths before fetching upstream', async () => {
    const tooLong = 'a'.repeat(MAX_DIRECTORY_PATH_LENGTH + 1)
    const tooDeep = Array.from({ length: MAX_DIRECTORY_PATH_SEGMENTS + 1 }, () => 'a').join('/')

    queryParams = { dir: 'lib', expand: 'lib' }
    await expect(handler(fakeEvent)).rejects.toMatchObject({ statusCode: 404 })

    for (const badPath of ['../lib', '/lib', 'lib//aws', 'lib/./aws', tooLong, tooDeep]) {
      queryParams = { dir: badPath }
      await expect(handler(fakeEvent)).rejects.toMatchObject({ statusCode: 404 })
      expect(setHeaderMock).toHaveBeenLastCalledWith(fakeEvent, 'Cache-Control', 'no-cache')

      queryParams = { expand: badPath }
      await expect(handler(fakeEvent)).rejects.toMatchObject({ statusCode: 404 })
      expect(setHeaderMock).toHaveBeenLastCalledWith(fakeEvent, 'Cache-Control', 'no-cache')
    }

    expect(upstreamFetchMock).not.toHaveBeenCalled()
  })
})
