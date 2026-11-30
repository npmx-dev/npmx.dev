import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { JsDelivrFileNode, PackageFileTree } from '#shared/types'
import {
  buildFileTreeSlice,
  clearFileTreeCache,
  convertToFileTree,
  fetchFileTree,
  FILE_TREE_CACHE_MAX_BYTES,
  FILE_TREE_CACHE_MAX_ENTRIES,
  FILE_TREE_CACHE_TTL_MS,
  getPackageFileTree,
} from '#server/utils/file-tree'

const getChildren = (node?: PackageFileTree): PackageFileTree[] => node?.children ?? []

const mockFetchOk = <T>(body: T) => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => body,
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const mockFetchError = (status: number) => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: false,
    status,
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const mockCreateError = () => {
  const createErrorMock = vi.fn((opts: { statusCode: number; message: string }) => opts)
  vi.stubGlobal('createError', createErrorMock)
  return createErrorMock
}

describe('convertToFileTree', () => {
  it('converts jsDelivr nodes to a sorted tree with directories first', () => {
    const input: JsDelivrFileNode[] = [
      { type: 'file', name: 'zeta.txt', size: 120 },
      {
        type: 'directory',
        name: 'src',
        files: [
          { type: 'file', name: 'b.ts', size: 5 },
          { type: 'file', name: 'a.ts', size: 3 },
        ],
      },
      { type: 'file', name: 'alpha.txt', size: 10 },
      {
        type: 'directory',
        name: 'assets',
        files: [{ type: 'file', name: 'logo-icon.svg', size: 42 }],
      },
    ]

    const tree = convertToFileTree(input)

    const names = tree.map(node => node.name)
    expect(names).toEqual(['assets', 'src', 'alpha.txt', 'zeta.txt'])

    const srcNode = tree.find(node => node.name === 'src')
    expect(srcNode?.type).toBe('directory')
    expect(getChildren(srcNode).map(child => child.name)).toEqual(['a.ts', 'b.ts'])
  })

  it('builds correct paths and preserves file sizes', () => {
    const input: JsDelivrFileNode[] = [
      {
        type: 'directory',
        name: 'src',
        files: [
          { type: 'file', name: 'index.ts', size: 100 },
          {
            type: 'directory',
            name: 'utils',
            files: [{ type: 'file', name: 'format.ts', size: 22 }],
          },
        ],
      },
    ]

    const tree = convertToFileTree(input)

    const src = tree[0]
    expect(src?.path).toBe('src')

    const indexFile = getChildren(src).find(child => child.name === 'index.ts')
    expect(indexFile?.path).toBe('src/index.ts')
    expect(indexFile?.size).toBe(100)

    const utilsDir = getChildren(src).find(child => child.name === 'utils')
    expect(utilsDir?.type).toBe('directory')

    const formatFile = getChildren(utilsDir).find(child => child.name === 'format.ts')
    expect(formatFile?.path).toBe('src/utils/format.ts')
    expect(formatFile?.size).toBe(22)
    expect(utilsDir?.size).toBe(22)
    expect(src?.size).toBe(122)
  })

  it('returns an empty tree for empty input', () => {
    const tree = convertToFileTree([])
    const empty: PackageFileTree[] = []
    expect(tree).toEqual(empty)
  })

  it('handles directories without a files property', () => {
    const input: JsDelivrFileNode[] = [
      {
        type: 'directory',
        name: 'src',
      },
    ]

    const tree = convertToFileTree(input)

    expect(tree[0]?.type).toBe('directory')
    expect(tree[0]?.size).toBe(0)
    expect(tree[0]?.children).toEqual([])
  })
})

describe('buildFileTreeSlice', () => {
  const sampleNodes: JsDelivrFileNode[] = [
    { type: 'file', name: 'index.js', hash: 'h1', size: 10 },
    {
      type: 'directory',
      name: 'lib',
      files: [
        {
          type: 'directory',
          name: 'aws',
          files: [
            { type: 'file', name: 's3.d.ts', hash: 'h2', size: 30 },
            { type: 'file', name: 'ec2.d.ts', hash: 'h3', size: 20 },
          ],
        },
        {
          type: 'directory',
          name: 'stripe',
          files: [{ type: 'file', name: 'client.d.ts', hash: 'h4', size: 40 }],
        },
        { type: 'file', name: 'index.d.ts', hash: 'h5', size: 5 },
      ],
    },
    { type: 'directory', name: 'empty', files: [] },
  ]

  it('inlines the full compact tree without hash or path when total nodes fit within inlineLimit', () => {
    const slice = buildFileTreeSlice(sampleNodes, { inlineLimit: 20 })

    expect(slice).toEqual([
      { name: 'empty', type: 'directory', size: 0, children: [] },
      {
        name: 'lib',
        type: 'directory',
        size: 95,
        children: [
          {
            name: 'aws',
            type: 'directory',
            size: 50,
            children: [
              { name: 'ec2.d.ts', type: 'file', size: 20 },
              { name: 's3.d.ts', type: 'file', size: 30 },
            ],
          },
          {
            name: 'stripe',
            type: 'directory',
            size: 40,
            children: [{ name: 'client.d.ts', type: 'file', size: 40 }],
          },
          { name: 'index.d.ts', type: 'file', size: 5 },
        ],
      },
      { name: 'index.js', type: 'file', size: 10 },
    ])
  })

  it('returns only root entries when the tree exceeds inlineLimit while preserving recursive sizes', () => {
    const slice = buildFileTreeSlice(sampleNodes, { inlineLimit: 2 })

    expect(slice).toEqual([
      { name: 'empty', type: 'directory', size: 0, children: [] },
      { name: 'lib', type: 'directory', size: 95 },
      { name: 'index.js', type: 'file', size: 10 },
    ])
  })

  it('returns only immediate children for a requested dir when its subtree exceeds inlineLimit', () => {
    const slice = buildFileTreeSlice(sampleNodes, { dir: 'lib', inlineLimit: 2 })

    expect(slice).toEqual([
      { name: 'aws', type: 'directory', size: 50 },
      { name: 'stripe', type: 'directory', size: 40 },
      { name: 'index.d.ts', type: 'file', size: 5 },
    ])
  })

  it('inlines a requested dir subtree when it fits within inlineLimit', () => {
    const slice = buildFileTreeSlice(sampleNodes, { dir: 'lib', inlineLimit: 20 })

    expect(slice).toEqual([
      {
        name: 'aws',
        type: 'directory',
        size: 50,
        children: [
          { name: 'ec2.d.ts', type: 'file', size: 20 },
          { name: 's3.d.ts', type: 'file', size: 30 },
        ],
      },
      {
        name: 'stripe',
        type: 'directory',
        size: 40,
        children: [{ name: 'client.d.ts', type: 'file', size: 40 }],
      },
      { name: 'index.d.ts', type: 'file', size: 5 },
    ])
  })

  it('expands only the ancestor chain for expand and keeps sibling directories shallow', () => {
    const slice = buildFileTreeSlice(sampleNodes, { expand: 'lib/aws', inlineLimit: 2 })

    expect(slice).toEqual([
      { name: 'empty', type: 'directory', size: 0, children: [] },
      {
        name: 'lib',
        type: 'directory',
        size: 95,
        children: [
          {
            name: 'aws',
            type: 'directory',
            size: 50,
            children: [
              { name: 'ec2.d.ts', type: 'file', size: 20 },
              { name: 's3.d.ts', type: 'file', size: 30 },
            ],
          },
          { name: 'stripe', type: 'directory', size: 40 },
          { name: 'index.d.ts', type: 'file', size: 5 },
        ],
      },
      { name: 'index.js', type: 'file', size: 10 },
    ])
  })

  it('omits the expanded target children when the target subtree exceeds inlineLimit', () => {
    const slice = buildFileTreeSlice(sampleNodes, { expand: 'lib', inlineLimit: 2 })

    expect(slice).toEqual([
      { name: 'empty', type: 'directory', size: 0, children: [] },
      {
        name: 'lib',
        type: 'directory',
        size: 95,
        children: [
          { name: 'aws', type: 'directory', size: 50 },
          { name: 'stripe', type: 'directory', size: 40 },
          { name: 'index.d.ts', type: 'file', size: 5 },
        ],
      },
      { name: 'index.js', type: 'file', size: 10 },
    ])
  })

  it('inlines the whole tree for expand when it fits within inlineLimit', () => {
    expect(buildFileTreeSlice(sampleNodes, { expand: 'lib/aws', inlineLimit: 20 })).toEqual(
      buildFileTreeSlice(sampleNodes, { inlineLimit: 20 }),
    )
  })

  it('returns null when dir or expand targets a missing path or a file', () => {
    expect(buildFileTreeSlice(sampleNodes, { dir: 'missing' })).toBeNull()
    expect(buildFileTreeSlice(sampleNodes, { dir: 'index.js' })).toBeNull()
    expect(buildFileTreeSlice(sampleNodes, { expand: 'lib/index.d.ts' })).toBeNull()
    expect(buildFileTreeSlice(sampleNodes, { expand: 'lib/missing' })).toBeNull()
  })
})

describe('fetchFileTree', () => {
  beforeEach(() => {
    clearFileTreeCache()
  })

  it('returns parsed json when response is ok and reuses cached result across calls', async () => {
    const body = {
      type: 'npm',
      name: 'pkg',
      version: '1.0.0',
      default: 'index.js',
      files: [],
    }

    const fetchMock = mockFetchOk(body)

    try {
      const [first, second] = await Promise.all([
        fetchFileTree('pkg', '1.0.0'),
        fetchFileTree('pkg', '1.0.0'),
      ])
      const third = await fetchFileTree('pkg', '1.0.0')
      expect(first).toEqual(body)
      expect(second).toEqual(body)
      expect(third).toEqual(body)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('evicts least-recently-used entries when exceeding the byte or entry cap', async () => {
    const halfCapText = JSON.stringify({
      type: 'npm',
      name: 'large',
      version: '1.0.0',
      files: [{ type: 'file', name: 'x'.repeat(Math.floor(FILE_TREE_CACHE_MAX_BYTES * 0.6)) }],
    })
    const fetchMock = vi.fn().mockImplementation(async () => ({
      ok: true,
      text: async () => halfCapText,
    }))
    vi.stubGlobal('fetch', fetchMock)

    try {
      await fetchFileTree('large-a', '1.0.0')
      await fetchFileTree('large-b', '1.0.0')
      await fetchFileTree('large-b', '1.0.0')
      expect(fetchMock).toHaveBeenCalledTimes(2)

      await fetchFileTree('large-a', '1.0.0')
      expect(fetchMock).toHaveBeenCalledTimes(3)

      clearFileTreeCache()
      fetchMock.mockClear()
      fetchMock.mockImplementation(async () => ({
        ok: true,
        text: async () => '{"type":"npm","name":"small","version":"1.0.0","files":[]}',
      }))

      for (let i = 0; i < FILE_TREE_CACHE_MAX_ENTRIES; i++) {
        await fetchFileTree(`pkg-${i}`, '1.0.0')
      }
      await fetchFileTree('pkg-0', '1.0.0')
      expect(fetchMock).toHaveBeenCalledTimes(FILE_TREE_CACHE_MAX_ENTRIES)

      await fetchFileTree('overflow', '1.0.0')
      expect(fetchMock).toHaveBeenCalledTimes(FILE_TREE_CACHE_MAX_ENTRIES + 1)

      await fetchFileTree('pkg-0', '1.0.0')
      expect(fetchMock).toHaveBeenCalledTimes(FILE_TREE_CACHE_MAX_ENTRIES + 1)

      await fetchFileTree('pkg-1', '1.0.0')
      expect(fetchMock).toHaveBeenCalledTimes(FILE_TREE_CACHE_MAX_ENTRIES + 2)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('returns oversized trees without retaining them or evicting cached entries', async () => {
    const smallText = JSON.stringify({
      type: 'npm',
      name: 'small',
      version: '1.0.0',
      files: [],
    })
    const oversizedText = JSON.stringify({
      type: 'npm',
      name: 'huge',
      version: '1.0.0',
      files: [{ type: 'file', name: 'x'.repeat(FILE_TREE_CACHE_MAX_BYTES + 1) }],
    })
    const fetchMock = vi.fn().mockImplementation(async (url: string) => ({
      ok: true,
      text: async () => (url.includes('/small@') ? smallText : oversizedText),
    }))
    vi.stubGlobal('fetch', fetchMock)

    try {
      expect(await fetchFileTree('small', '1.0.0')).toEqual(JSON.parse(smallText))
      expect(await fetchFileTree('huge', '1.0.0')).toEqual(JSON.parse(oversizedText))
      expect(await fetchFileTree('huge', '1.0.0')).toEqual(JSON.parse(oversizedText))
      expect(await fetchFileTree('small', '1.0.0')).toEqual(JSON.parse(smallText))
      expect(fetchMock).toHaveBeenCalledTimes(3)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('expires cached entries after the TTL window', async () => {
    vi.useFakeTimers()
    const fetchMock = mockFetchOk({
      type: 'npm',
      name: 'pkg',
      version: '1.0.0',
      files: [],
    })

    try {
      await fetchFileTree('pkg', '1.0.0')
      vi.advanceTimersByTime(FILE_TREE_CACHE_TTL_MS - 1000)
      await fetchFileTree('pkg', '1.0.0')
      expect(fetchMock).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(2000)
      await fetchFileTree('pkg', '1.0.0')
      expect(fetchMock).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  })

  it('shares the cache with AbortSignal callers while still honouring cancellation', async () => {
    let resolveFetch!: (value: { ok: boolean; json: () => Promise<unknown> }) => void
    const fetchMock = vi.fn(
      () =>
        new Promise<{ ok: boolean; json: () => Promise<unknown> }>(resolve => {
          resolveFetch = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)

    try {
      const controller = new AbortController()
      const sharedCall = fetchFileTree('pkg', '1.0.0')
      const abortedCall = fetchFileTree('pkg', '1.0.0', controller.signal)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      controller.abort()
      await expect(abortedCall).rejects.toMatchObject({ name: 'AbortError' })

      const body = { type: 'npm', name: 'pkg', version: '1.0.0', files: [] }
      resolveFetch({ ok: true, json: async () => body })
      expect(await sharedCall).toEqual(body)

      const cachedSignalCall = await fetchFileTree('pkg', '1.0.0', new AbortController().signal)
      expect(cachedSignalCall).toEqual(body)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      const preAborted = new AbortController()
      preAborted.abort()
      await expect(fetchFileTree('pkg', '1.0.0', preAborted.signal)).rejects.toMatchObject({
        name: 'AbortError',
      })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('throws a 404 error without caching when package is not found', async () => {
    const fetchMock = mockFetchError(404)
    mockCreateError()

    try {
      await expect(fetchFileTree('pkg', '1.0.0')).rejects.toMatchObject({ statusCode: 404 })
      await expect(fetchFileTree('pkg', '1.0.0')).rejects.toMatchObject({ statusCode: 404 })
      expect(fetchMock).toHaveBeenCalledTimes(2)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('throws a 502 error for non-404 failures', async () => {
    mockFetchError(500)
    mockCreateError()

    try {
      await expect(fetchFileTree('pkg', '1.0.0')).rejects.toMatchObject({ statusCode: 502 })
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('getPackageFileTree', () => {
  beforeEach(() => {
    clearFileTreeCache()
  })
  it('returns metadata and a converted tree', async () => {
    const body = {
      type: 'npm',
      name: 'pkg',
      version: '1.0.0',
      default: 'index.js',
      files: [
        {
          type: 'directory',
          name: 'src',
          files: [{ type: 'file', name: 'index.js', size: 5 }],
        },
      ],
    }

    mockFetchOk(body)

    try {
      const result = await getPackageFileTree('pkg', '1.0.0')
      expect(result.package).toBe('pkg')
      expect(result.version).toBe('1.0.0')
      expect(result.default).toBe('index.js')
      expect(result.tree[0]?.path).toBe('src')
      expect(result.tree[0]?.children?.[0]?.path).toBe('src/index.js')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('returns undefined when default is missing', async () => {
    const body = {
      type: 'npm',
      name: 'pkg',
      version: '1.0.0',
      files: [],
    }

    mockFetchOk(body)

    try {
      const result = await getPackageFileTree('pkg', '1.0.0')
      expect(result.default).toBeUndefined()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
