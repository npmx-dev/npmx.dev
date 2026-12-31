import { mountSuspended, mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick, type Component } from 'vue'

function getQuery(event: { url: URL }): Record<string, string> {
  return Object.fromEntries(event.url.searchParams)
}

const fetchFileContent = vi.fn()

const pages = import.meta.glob('/app/pages/package-code/**/*.vue', {
  eager: true,
  import: 'default',
})

const PackageCodePage = pages[
  '/app/pages/package-code/[[org]]/[packageName]/v/[version]/[...filePath].vue'
] as Component

mockNuxtImport('usePackage', () => {
  return () => ({
    data: ref({
      'name': '@types/vscode',
      'dist-tags': { latest: '1.118.0' },
      'versions': { '1.118.0': { version: '1.118.0' } },
      'requestedVersion': { version: '1.118.0' },
    }),
  })
})

mockNuxtImport('useCommandPalettePackageVersions', () => {
  return () => ({
    versions: ref(['1.118.0']),
    ensureLoaded: vi.fn(),
  })
})

function registerCodeFileEndpoint() {
  registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', () => ({
    package: '@types/vscode',
    version: '1.118.0',
    tree: [{ name: 'index.d.ts', path: 'index.d.ts', type: 'file', size: 100 }],
  }))

  registerEndpoint('/api/registry/file/@types/vscode/v/1.118.0/index.d.ts', () => ({
    package: '@types/vscode',
    version: '1.118.0',
    path: 'index.d.ts',
    language: 'typescript',
    contentType: 'text/typescript',
    content: 'const value = 1',
    html: '<pre><code><span class="line">const value = 1</span></code></pre>',
    lines: 1,
  }))
}

describe('package code page', () => {
  const mounted: Array<{ unmount: () => void }> = []

  async function mountPage(route: string) {
    const component = await mountSuspended(PackageCodePage, {
      route,
      shallow: true,
    })
    mounted.push(component)
    return component
  }

  async function emitLineClick(
    component: Awaited<ReturnType<typeof mountPage>>,
    lineNum: number,
    options: { shiftKey?: boolean } = {},
  ) {
    const viewer = component.findComponent({ name: 'CodeViewer' })
    viewer.vm.$emit('lineClick', lineNum, new MouseEvent('click', { ...options }))
    await nextTick()
    return viewer
  }

  beforeEach(() => {
    clearNuxtData()
    fetchFileContent.mockClear()
  })

  afterEach(() => {
    while (mounted.length > 0) {
      mounted.pop()?.unmount()
    }
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.search,
    )
  })

  it('shows the raw-file fallback instead of loading forever for large files', async () => {
    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', () => ({
      package: '@types/vscode',
      version: '1.118.0',
      tree: [{ name: 'index.d.ts', path: 'index.d.ts', type: 'file', size: 720 * 1024 }],
    }))

    registerEndpoint('/api/registry/file/@types/vscode/v/1.118.0/index.d.ts', () => {
      fetchFileContent()
      return {
        content: '',
        html: '',
        lines: 0,
        contentType: 'text/plain',
      }
    })

    const component = await mountPage('/package-code/@types/vscode/v/1.118.0/index.d.ts')

    await vi.waitFor(() => {
      expect(component.text()).toContain('File too large')
    })

    expect(component.text()).not.toContain('Loading file')
    expect(fetchFileContent).not.toHaveBeenCalled()

    const rawFileLink = component.findComponent({ name: 'LinkBase' })
    expect(rawFileLink.props('to')).toBe(
      'https://cdn.jsdelivr.net/npm/@types/vscode@1.118.0/index.d.ts',
    )
  })

  it('requests an expanded ancestor slice for deep-linked files and hydrates missing paths', async () => {
    const requestedQueries: Array<Record<string, unknown>> = []

    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', event => {
      const query = getQuery(event)
      requestedQueries.push({ ...query })
      return {
        package: '@types/vscode',
        version: '1.118.0',
        tree: [
          {
            name: 'lib',
            type: 'directory',
            size: 100,
            children: [
              {
                name: 'deep',
                type: 'directory',
                size: 100,
                children: [{ name: 'index.d.ts', type: 'file', size: 100 }],
              },
            ],
          },
        ],
      }
    })

    registerEndpoint('/api/registry/file/@types/vscode/v/1.118.0/lib/deep/index.d.ts', () => {
      fetchFileContent()
      return {
        package: '@types/vscode',
        version: '1.118.0',
        path: 'lib/deep/index.d.ts',
        language: 'typescript',
        contentType: 'text/typescript',
        content: 'export {}',
        html: '<pre><code><span class="line">export {}</span></code></pre>',
        lines: 1,
      }
    })

    const component = await mountPage('/package-code/@types/vscode/v/1.118.0/lib/deep/index.d.ts')

    await vi.waitFor(() => {
      const viewer = component.findComponent({ name: 'CodeViewer' })
      expect(viewer.exists()).toBe(true)
      expect(viewer.props('html')).toBe(
        '<pre><code><span class="line">export {}</span></code></pre>',
      )
      expect(component.findComponent({ name: 'CodeSkeletonLoader' }).exists()).toBe(false)

      const tree = component.findComponent({ name: 'CodeFileTree' }).props('tree')
      expect(tree[0].path).toBe('lib')
      expect(tree[0].children[0].path).toBe('lib/deep')
      expect(tree[0].children[0].children[0].path).toBe('lib/deep/index.d.ts')
    })

    expect(fetchFileContent).toHaveBeenCalledTimes(1)
    expect(requestedQueries).toEqual([{ expand: 'lib/deep' }])
  })

  it('fetches directory children when deep-linking directly to an unloaded directory', async () => {
    const requestedQueries: Array<Record<string, unknown>> = []

    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', event => {
      const query = getQuery(event)
      requestedQueries.push({ ...query })

      if (query.dir === 'lib/deep') {
        return {
          package: '@types/vscode',
          version: '1.118.0',
          tree: [{ name: 'inside.d.ts', type: 'file', size: 42 }],
        }
      }

      return {
        package: '@types/vscode',
        version: '1.118.0',
        tree: [
          {
            name: 'lib',
            type: 'directory',
            size: 42,
            children: [{ name: 'deep', type: 'directory', size: 42 }],
          },
        ],
      }
    })

    const component = await mountPage('/package-code/@types/vscode/v/1.118.0/lib/deep')

    await vi.waitFor(() => {
      expect(requestedQueries).toEqual([{ expand: 'lib' }, { dir: 'lib/deep' }])
    })

    const listing = component.findComponent({ name: 'CodeDirectoryListing' })
    expect(listing.exists()).toBe(true)
    expect(listing.props('tree')[0].children[0].children).toEqual([
      { name: 'inside.d.ts', path: 'lib/deep/inside.d.ts', type: 'file', size: 42 },
    ])
  })

  it('falls back to the root listing when a deep link expand returns 404', async () => {
    const requestedQueries: Array<Record<string, unknown>> = []

    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', event => {
      const query = getQuery(event)
      requestedQueries.push({ ...query })

      if (query.expand === 'does/not') {
        throw createError({ statusCode: 404, message: 'Directory not found' })
      }

      return {
        package: '@types/vscode',
        version: '1.118.0',
        tree: [{ name: 'package.json', type: 'file', size: 100 }],
      }
    })

    const component = await mountPage('/package-code/@types/vscode/v/1.118.0/does/not/exist.ts')

    await vi.waitFor(() => {
      expect(requestedQueries).toEqual([{ expand: 'does/not' }, {}])
    })

    expect(component.findComponent({ name: 'CodeDirectoryListing' }).exists()).toBe(true)
    expect(component.text()).not.toContain('Failed to load files')
  })

  it('does not retry a deep link expand that returns 404 under a known directory', async () => {
    const requestedQueries: Array<Record<string, unknown>> = []

    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', event => {
      const query = getQuery(event)
      requestedQueries.push({ ...query })

      if (query.expand === 'lib/missing') {
        throw createError({ statusCode: 404, message: 'Directory not found' })
      }

      return {
        package: '@types/vscode',
        version: '1.118.0',
        tree: [{ name: 'lib', type: 'directory', size: 12 }],
      }
    })

    const component = await mountPage(
      '/package-code/@types/vscode/v/1.118.0/lib/missing/index.d.ts',
    )

    await vi.waitFor(() => {
      expect(component.findComponent({ name: 'CodeDirectoryListing' }).exists()).toBe(true)
    })

    expect(requestedQueries).toEqual([{ expand: 'lib/missing' }, {}])
    expect(component.find('[role="alert"]').exists()).toBe(false)
  })

  it('lazy-loads a directory slice when CodeFileTree emits expandDir', async () => {
    const requestedQueries: Array<Record<string, unknown>> = []

    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', event => {
      const query = getQuery(event)
      requestedQueries.push({ ...query })

      if (query.dir === 'lib') {
        return {
          package: '@types/vscode',
          version: '1.118.0',
          tree: [{ name: 'child.d.ts', type: 'file', size: 12 }],
        }
      }

      return {
        package: '@types/vscode',
        version: '1.118.0',
        tree: [{ name: 'lib', type: 'directory', size: 12 }],
      }
    })

    const component = await mountPage('/package-code/@types/vscode/v/1.118.0')

    await vi.waitFor(() => {
      expect(component.findComponent({ name: 'CodeFileTree' }).exists()).toBe(true)
    })

    const fileTreeComponent = component.findComponent({ name: 'CodeFileTree' })
    fileTreeComponent.vm.$emit('expandDir', 'lib')

    await vi.waitFor(() => {
      expect(requestedQueries).toEqual([{}, { dir: 'lib' }])
      expect(fileTreeComponent.props('tree')[0].children).toEqual([
        { name: 'child.d.ts', path: 'lib/child.d.ts', type: 'file', size: 12 },
      ])
    })
  })

  it('loads an unloaded ancestor chain on client-side navigation without remounting', async () => {
    const requestedQueries: Array<Record<string, unknown>> = []

    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', event => {
      const query = getQuery(event)
      requestedQueries.push({ ...query })

      return {
        package: '@types/vscode',
        version: '1.118.0',
        tree: [
          {
            name: 'lib',
            type: 'directory',
            size: 10,
            ...(query.expand === 'lib/deep'
              ? {
                  children: [
                    {
                      name: 'deep',
                      type: 'directory',
                      size: 10,
                      children: [{ name: 'index.d.ts', type: 'file', size: 10 }],
                    },
                  ],
                }
              : {}),
          },
        ],
      }
    })

    registerEndpoint('/api/registry/file/@types/vscode/v/1.118.0/lib/deep/index.d.ts', () => {
      fetchFileContent()
      return {
        package: '@types/vscode',
        version: '1.118.0',
        path: 'lib/deep/index.d.ts',
        language: 'typescript',
        contentType: 'text/typescript',
        content: 'export {}',
        html: '<pre>navigated file</pre>',
        lines: 1,
      }
    })

    const component = await mountPage('/package-code/@types/vscode/v/1.118.0')

    await vi.waitFor(() => {
      expect(component.findComponent({ name: 'CodeDirectoryListing' }).exists()).toBe(true)
    })

    await component.vm.$router.push('/package-code/@types/vscode/v/1.118.0/lib/deep/index.d.ts')

    await vi.waitFor(() => {
      expect(requestedQueries).toEqual([{}, { expand: 'lib/deep' }])
      const viewer = component.findComponent({ name: 'CodeViewer' })
      expect(viewer.exists()).toBe(true)
      expect(viewer.props('html')).toBe('<pre>navigated file</pre>')
      expect(component.findComponent({ name: 'CodeSkeletonLoader' }).exists()).toBe(false)
    })
  })

  it('shows a retryable error instead of an empty directory when navigating to an unloaded dir fails', async () => {
    let shouldFail = true

    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', event => {
      const query = getQuery(event)

      if (query.dir === 'lib') {
        if (shouldFail) {
          throw createError({ statusCode: 500, message: 'Upstream failure' })
        }
        return {
          package: '@types/vscode',
          version: '1.118.0',
          tree: [{ name: 'loaded.d.ts', type: 'file', size: 16 }],
        }
      }

      return {
        package: '@types/vscode',
        version: '1.118.0',
        tree: [{ name: 'lib', type: 'directory', size: 16 }],
      }
    })

    const component = await mountPage('/package-code/@types/vscode/v/1.118.0')

    await vi.waitFor(() => {
      expect(component.findComponent({ name: 'CodeDirectoryListing' }).exists()).toBe(true)
    })

    await component.vm.$router.push('/package-code/@types/vscode/v/1.118.0/lib')

    await vi.waitFor(() => {
      expect(component.find('[role="alert"]').exists()).toBe(true)
      expect(component.findComponent({ name: 'CodeDirectoryListing' }).exists()).toBe(false)
    })

    shouldFail = false
    const retryButton = component.find('[role="alert"]').findComponent({ name: 'ButtonBase' })
    expect(retryButton.exists()).toBe(true)
    await retryButton.trigger('click')

    await vi.waitFor(() => {
      const listing = component.findComponent({ name: 'CodeDirectoryListing' })
      expect(listing.exists()).toBe(true)
      expect(listing.props('tree')[0].children).toEqual([
        { name: 'loaded.d.ts', path: 'lib/loaded.d.ts', type: 'file', size: 16 },
      ])
    })
  })

  it('keeps the root tree when the initial directory request fails', async () => {
    let shouldFail = true

    registerEndpoint('/api/registry/files/@types/vscode/v/1.118.0', event => {
      const query = getQuery(event)

      if (query.dir === 'lib') {
        if (shouldFail) {
          throw createError({ statusCode: 500, message: 'Upstream failure' })
        }
        return {
          package: '@types/vscode',
          version: '1.118.0',
          tree: [{ name: 'loaded.d.ts', type: 'file', size: 16 }],
        }
      }

      return {
        package: '@types/vscode',
        version: '1.118.0',
        tree: [{ name: 'lib', type: 'directory', size: 16 }],
      }
    })

    const component = await mountPage('/package-code/@types/vscode/v/1.118.0/lib')

    await vi.waitFor(() => {
      expect(component.findComponent({ name: 'CodeFileTree' }).exists()).toBe(true)
      expect(component.find('[role="alert"]').exists()).toBe(true)
    })

    shouldFail = false
    await component.find('[role="alert"]').findComponent({ name: 'ButtonBase' }).trigger('click')

    await vi.waitFor(() => {
      const listing = component.findComponent({ name: 'CodeDirectoryListing' })
      expect(listing.exists()).toBe(true)
      expect(listing.props('tree')[0].children).toEqual([
        { name: 'loaded.d.ts', path: 'lib/loaded.d.ts', type: 'file', size: 16 },
      ])
    })
  })

  it('clears the shift-click anchor when history navigation replaces the selection', async () => {
    registerCodeFileEndpoint()
    const component = await mountPage('/package-code/@types/vscode/v/1.118.0/index.d.ts#L10')

    await vi.waitFor(() => {
      expect(component.findComponent({ name: 'CodeViewer' }).exists()).toBe(true)
    })

    const viewer = await emitLineClick(component, 20)
    expect(viewer.props('selectedLines')).toEqual({ start: 20, end: 20 })

    window.history.replaceState(window.history.state, '', '#L5-L10')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await nextTick()
    expect(viewer.props('selectedLines')).toEqual({ start: 5, end: 10 })

    await emitLineClick(component, 30, { shiftKey: true })
    expect(viewer.props('selectedLines')).toEqual({ start: 5, end: 30 })
    expect(window.location.hash).toBe('#L5-L30')
  })
})
