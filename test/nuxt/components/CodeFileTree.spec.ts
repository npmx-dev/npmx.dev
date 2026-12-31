import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vite-plus/test'
import CodeFileTree from '~/components/Code/FileTree.vue'

const mockTree: PackageFileTree[] = [
  {
    name: 'distribution',
    type: 'directory',
    path: 'distribution',
    children: [
      {
        name: 'core',
        type: 'directory',
        path: 'distribution/core',
        children: [
          {
            name: 'constants.d.ts',
            type: 'file',
            path: 'distribution/core/constants.d.ts',
          },
        ],
      },
      {
        name: 'types',
        type: 'directory',
        path: 'distribution/types',
        children: [
          {
            name: 'common.d.ts',
            type: 'file',
            path: 'distribution/types/common.d.ts',
          },
        ],
      },
    ],
  },
]

function findDirButton(wrapper: Awaited<ReturnType<typeof mountCodeFileTree>>, name: string) {
  return wrapper.findAll('button').find(button => button.text().trim() === name)
}

async function mountCodeFileTree() {
  return mountSuspended(CodeFileTree, {
    attachTo: document.body,
    props: {
      tree: mockTree,
      currentPath: 'distribution/core/constants.d.ts',
      baseUrl: '/package-code/ky/v/1.14.3/distribution/core/constants.d.ts?test=tree',
      baseRoute: {
        params: {
          packageName: 'ky',
          version: '1.14.3',
          filePath: '',
        },
      },
    },
  })
}

describe('CodeFileTree', () => {
  it('expands and collapses a directory when clicked', async () => {
    const wrapper = await mountCodeFileTree()
    try {
      await vi.waitFor(() => {
        expect(wrapper.text()).toContain('constants.d.ts')
        expect(wrapper.text()).not.toContain('common.d.ts')
      })

      const coreButton = findDirButton(wrapper, 'core')
      expect(coreButton).toBeDefined()
      await coreButton!.trigger('click')

      await vi.waitFor(() => {
        expect(wrapper.text()).not.toContain('constants.d.ts')
        expect(wrapper.text()).not.toContain('common.d.ts')
      })

      const typesButton = findDirButton(wrapper, 'types')
      expect(typesButton).toBeDefined()
      await typesButton!.trigger('click')

      await vi.waitFor(() => {
        expect(wrapper.text()).toContain('common.d.ts')
        expect(wrapper.text()).not.toContain('constants.d.ts')
      })
    } finally {
      wrapper.unmount()
    }
  })

  it('emits expandDir when expanding an unloaded directory and shows loading state', async () => {
    const lazyTree: PackageFileTree[] = [
      {
        name: 'lazy-dir',
        type: 'directory',
        path: 'lazy-dir',
      },
      {
        name: 'loaded-dir',
        type: 'directory',
        path: 'loaded-dir',
        children: [{ name: 'index.ts', type: 'file', path: 'loaded-dir/index.ts' }],
      },
    ]

    const wrapper = await mountSuspended(CodeFileTree, {
      attachTo: document.body,
      props: {
        tree: lazyTree,
        currentPath: '',
        baseUrl: '/package-code/lazy/v/1.0.0?test=lazy',
        baseRoute: {
          params: {
            packageName: 'lazy',
            version: '1.0.0',
            filePath: '',
          },
        },
        loadingDirs: new Set<string>(),
      },
    })

    try {
      const loadedButton = findDirButton(wrapper, 'loaded-dir')
      await loadedButton!.trigger('click')
      expect(wrapper.emitted('expandDir')).toBeUndefined()

      const lazyButton = findDirButton(wrapper, 'lazy-dir')
      await lazyButton!.trigger('click')
      expect(wrapper.emitted('expandDir')).toEqual([['lazy-dir']])

      await wrapper.setProps({ loadingDirs: new Set(['lazy-dir']) })
      expect(lazyButton!.attributes('aria-busy')).toBe('true')
    } finally {
      wrapper.unmount()
    }
  })

  it('forwards expandDir and loading state from nested directory levels', async () => {
    const baseUrl = '/package-code/nested/v/1.0.0?test=nested'

    const wrapper = await mountSuspended(CodeFileTree, {
      attachTo: document.body,
      props: {
        tree: [
          {
            name: 'outer',
            type: 'directory',
            path: 'outer',
            children: [{ name: 'inner', type: 'directory', path: 'outer/inner' }],
          },
        ],
        currentPath: '',
        baseUrl,
        baseRoute: {
          params: {
            packageName: 'nested',
            version: '1.0.0',
            filePath: '',
          },
        },
        loadingDirs: new Set<string>(),
      },
    })

    try {
      await findDirButton(wrapper, 'outer')!.trigger('click')

      const innerButton = findDirButton(wrapper, 'inner')!
      await innerButton.trigger('click')
      expect(wrapper.emitted('expandDir')).toEqual([['outer/inner']])

      await wrapper.setProps({ loadingDirs: new Set(['outer/inner']) })
      expect(innerButton.attributes('aria-busy')).toBe('true')
    } finally {
      wrapper.unmount()
    }
  })

  it('requests children on mount for persisted expanded directories that are unloaded', async () => {
    const baseUrl = '/package-code/persisted/v/1.0.0?test=persisted'
    useFileTreeState(baseUrl).toggleDir('persisted-dir')

    const wrapper = await mountSuspended(CodeFileTree, {
      attachTo: document.body,
      props: {
        tree: [{ name: 'persisted-dir', type: 'directory', path: 'persisted-dir' }],
        currentPath: '',
        baseUrl,
        baseRoute: {
          params: {
            packageName: 'persisted',
            version: '1.0.0',
            filePath: '',
          },
        },
        loadingDirs: new Set<string>(),
      },
    })

    try {
      expect(wrapper.emitted('expandDir')).toEqual([['persisted-dir']])
    } finally {
      wrapper.unmount()
    }
  })

  it('expands only the ancestors whose directory contents are loaded', async () => {
    const baseUrl = '/package-code/loaded-ancestors/v/1.0.0?test=loaded-ancestors'
    const wrapper = await mountSuspended(CodeFileTree, {
      attachTo: document.body,
      props: {
        tree: [
          {
            name: 'loaded',
            path: 'loaded',
            type: 'directory',
            children: [{ name: 'inner', path: 'loaded/inner', type: 'directory', children: [] }],
          },
          { name: 'unloaded', path: 'unloaded', type: 'directory' },
        ],
        currentPath: 'unloaded/deep/index.ts',
        baseUrl,
        baseRoute: {
          params: {
            packageName: 'loaded-ancestors',
            version: '1.0.0',
            filePath: '',
          },
        },
      },
    })

    try {
      const { isExpanded } = useFileTreeState(baseUrl)
      expect(isExpanded('unloaded')).toBe(false)

      await wrapper.setProps({ currentPath: 'loaded/inner/index.ts' })

      await vi.waitFor(() => {
        expect(isExpanded('loaded')).toBe(true)
        expect(isExpanded('loaded/inner')).toBe(true)
      })
    } finally {
      wrapper.unmount()
    }
  })

  it('expands ancestors once their directory contents arrive', async () => {
    const baseUrl = '/package-code/arriving/v/1.0.0?test=arriving'
    const wrapper = await mountSuspended(CodeFileTree, {
      attachTo: document.body,
      props: {
        tree: [
          { name: 'lib', path: 'lib', type: 'directory' },
          { name: 'other', path: 'other', type: 'directory' },
        ],
        currentPath: 'lib/deep/index.ts',
        baseUrl,
        baseRoute: {
          params: {
            packageName: 'arriving',
            version: '1.0.0',
            filePath: '',
          },
        },
      },
    })

    try {
      const { isExpanded } = useFileTreeState(baseUrl)
      expect(isExpanded('lib')).toBe(false)

      await wrapper.setProps({
        tree: [
          {
            name: 'lib',
            path: 'lib',
            type: 'directory',
            children: [{ name: 'deep', path: 'lib/deep', type: 'directory' }],
          },
          { name: 'other', path: 'other', type: 'directory' },
        ],
      })

      await vi.waitFor(() => {
        expect(isExpanded('lib')).toBe(true)
        expect(isExpanded('lib/deep')).toBe(false)
      })
    } finally {
      wrapper.unmount()
    }
  })

  it('does not request an expanded directory that is active or already loading', async () => {
    const baseUrl = '/package-code/guarded/v/1.0.0?test=guarded'
    const { toggleDir } = useFileTreeState(baseUrl)
    toggleDir('active-dir')
    toggleDir('loading-dir')

    const wrapper = await mountSuspended(CodeFileTree, {
      attachTo: document.body,
      props: {
        tree: [
          { name: 'active-dir', path: 'active-dir', type: 'directory' },
          { name: 'loading-dir', path: 'loading-dir', type: 'directory' },
        ],
        currentPath: 'active-dir/index.ts',
        baseUrl,
        baseRoute: {
          params: {
            packageName: 'guarded',
            version: '1.0.0',
            filePath: '',
          },
        },
        loadingDirs: new Set(['loading-dir']),
      },
    })

    try {
      expect(wrapper.emitted('expandDir')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })

  it('does not re-expand a collapsed ancestor when tree prop updates for the same currentPath', async () => {
    const baseUrl = '/package-code/collapse-stay/v/1.0.0?test=collapse-stay'
    const wrapper = await mountSuspended(CodeFileTree, {
      attachTo: document.body,
      props: {
        tree: mockTree,
        currentPath: 'distribution/core/constants.d.ts',
        baseUrl,
        baseRoute: {
          params: {
            packageName: 'collapse-stay',
            version: '1.0.0',
            filePath: '',
          },
        },
      },
    })

    try {
      await vi.waitFor(() => {
        expect(wrapper.text()).toContain('constants.d.ts')
      })

      const coreButton = findDirButton(wrapper, 'core')
      await coreButton!.trigger('click')
      await vi.waitFor(() => {
        expect(wrapper.text()).not.toContain('constants.d.ts')
      })

      useFileTreeState(baseUrl).toggleDir('new-dir')
      await wrapper.setProps({
        tree: [...mockTree, { name: 'new-dir', path: 'new-dir', type: 'directory' }],
      })
      expect(wrapper.emitted('expandDir')).toEqual([['new-dir']])
      expect(wrapper.text()).not.toContain('constants.d.ts')
    } finally {
      wrapper.unmount()
    }
  })
})
