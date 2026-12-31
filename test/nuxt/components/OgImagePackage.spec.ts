import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi, beforeEach } from 'vite-plus/test'

const {
  mockUseResolvedVersion,
  mockUsePackage,
  mockUseRepoMeta,
  mockFetchPackageDownloadEvolution,
} = vi.hoisted(() => ({
  mockUseResolvedVersion: vi.fn(),
  mockUsePackage: vi.fn(),
  mockUseRepoMeta: vi.fn(),
  mockFetchPackageDownloadEvolution: vi.fn().mockResolvedValue([]),
}))

mockNuxtImport('useResolvedVersion', () => mockUseResolvedVersion)
mockNuxtImport('usePackage', () => mockUsePackage)
mockNuxtImport('useRepoMeta', () => mockUseRepoMeta)
mockNuxtImport('normalizeGitUrl', () => () => 'https://github.com/test/repo')

// Mock explicit imports used by sparkline
vi.mock('~/utils/npm/api', () => ({
  fetchNpmDownloadsRange: vi.fn().mockResolvedValue(null),
}))
vi.mock('~/composables/useCharts', () => ({
  useCharts: vi.fn().mockReturnValue({
    fetchPackageDownloadEvolution: mockFetchPackageDownloadEvolution,
  }),
}))

import OgImagePackage from '~/components/OgImage/Package.takumi.vue'

describe('OgImagePackage', () => {
  const baseProps = {
    name: 'test-package',
    version: '1.0.0',
    variant: 'download-chart' as const,
  }

  function setupMocks(
    overrides: {
      stars?: number
      license?: string | null
      packageName?: string
      downloads?: number
    } = {},
  ) {
    const {
      stars = 0,
      license = 'MIT',
      packageName = 'test-package',
      downloads = 12500,
    } = overrides

    // Mock weekly evolution to provide download counts
    mockFetchPackageDownloadEvolution.mockResolvedValue(downloads > 0 ? [{ value: downloads }] : [])

    // Mock $fetch for likes endpoint
    vi.spyOn(
      globalThis as unknown as { $fetch: (url: string) => Promise<unknown> },
      '$fetch',
    ).mockImplementation((url: string) => {
      if (typeof url === 'string' && url.includes('/api/social/likes/')) {
        return Promise.resolve({ totalLikes: 0, topLikedRank: null })
      }
      return Promise.resolve(null)
    })

    mockUseResolvedVersion.mockReturnValue({
      data: ref('1.0.0'),
      status: ref('success'),
      error: ref(null),
    })

    mockUsePackage.mockReturnValue({
      data: ref({
        name: packageName,
        license,
        requestedVersion: {
          repository: { url: 'git+https://github.com/test/repo.git' },
        },
      }),
      refresh: vi.fn().mockResolvedValue(undefined),
    })

    mockUseRepoMeta.mockReturnValue({
      meta: computed(() => null),
      repoRef: computed(() => ({ owner: 'test', repo: 'repo' })),
      forks: computed(() => 0),
      forksLink: computed(() => ''),
      stars: computed(() => stars),
      refresh: vi.fn().mockResolvedValue(undefined),
    })

    registerEndpoint(`/api/social/likes/${packageName}`, () => ({
      totalLikes: 0,
      topLikedRank: null,
    }))
  }

  beforeEach(() => {
    mockUseResolvedVersion.mockReset()
    mockUsePackage.mockReset()
    mockUseRepoMeta.mockReset()
    vi.restoreAllMocks()
  })

  it('renders the package name', async () => {
    setupMocks({ packageName: 'vue' })

    const component = await mountSuspended(OgImagePackage, {
      props: { ...baseProps, name: 'vue' },
    })

    expect(component.text()).toContain('vue')
  })

  describe('license', () => {
    it('renders the license when present', async () => {
      setupMocks({ license: 'MIT' })

      const component = await mountSuspended(OgImagePackage, {
        props: baseProps,
      })

      expect(component.text()).toContain('MIT')
    })

    it('hides the license section when license is missing', async () => {
      setupMocks({ license: null })

      const component = await mountSuspended(OgImagePackage, {
        props: baseProps,
      })

      expect(component.find('[data-testid="license"]').exists()).toBe(false)
    })
  })

  describe('stars', () => {
    it('hides stars section when count is 0', async () => {
      setupMocks({ stars: 0 })

      const component = await mountSuspended(OgImagePackage, {
        props: baseProps,
      })

      expect(component.find('[data-testid="stars"]').exists()).toBe(false)
    })

    it('shows formatted stars when count is positive', async () => {
      setupMocks({ stars: 45200 })

      const component = await mountSuspended(OgImagePackage, {
        props: baseProps,
      })

      expect(component.text()).toContain('45.2K')
    })
  })

  describe('downloads', () => {
    it('shows formatted downloads when present', async () => {
      setupMocks({ downloads: 12500 })

      const component = await mountSuspended(OgImagePackage, {
        props: baseProps,
      })

      expect(component.find('[data-testid="downloads"]').exists()).toBe(true)
      expect(component.text()).toContain('12.5K')
      expect(component.text()).toContain('/wk')
    })

    it('hides downloads when count is 0', async () => {
      setupMocks({ downloads: 0 })

      const component = await mountSuspended(OgImagePackage, {
        props: baseProps,
      })

      expect(component.find('[data-testid="downloads"]').exists()).toBe(false)
    })
  })

  it('renders repo info', async () => {
    setupMocks()

    const component = await mountSuspended(OgImagePackage, {
      props: baseProps,
    })

    expect(component.text()).toContain('test/repo')
  })

  it('bounds the function-tree docs fetch with a timeout and degrades when it rejects', async () => {
    setupMocks({ packageName: 'test-package' })
    const fetchSpy = vi
      .spyOn(globalThis as unknown as { $fetch: (url: string) => Promise<unknown> }, '$fetch')
      .mockImplementation((url: string) => {
        if (typeof url === 'string' && url.includes('/api/registry/docs/')) {
          return Promise.reject(new Error('timeout'))
        }
        return Promise.resolve({ totalLikes: 0, userHasLiked: false })
      })

    const component = await mountSuspended(OgImagePackage, {
      props: { ...baseProps, variant: 'function-tree' },
    })

    expect(fetchSpy).toHaveBeenCalledWith('/api/registry/docs/test-package/v/1.0.0', {
      timeout: 3000,
    })
    expect(component.text()).toContain('test-package')
  })
})
