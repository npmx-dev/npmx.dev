import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { ref } from 'vue'

const { mockFetchPackageDownloadEvolution, mockFetchNpmLatestDownloadsDay } = vi.hoisted(() => ({
  mockFetchPackageDownloadEvolution: vi.fn(),
  mockFetchNpmLatestDownloadsDay: vi.fn(),
}))

vi.mock('~/utils/npm/api', () => ({
  fetchNpmLatestDownloadsDay: mockFetchNpmLatestDownloadsDay,
}))

mockNuxtImport('useCharts', () => () => ({
  fetchPackageDownloadEvolution: mockFetchPackageDownloadEvolution,
  fetchPackageLikesEvolution: vi.fn(async () => []),
  fetchRepoContributorsEvolution: vi.fn(async () => []),
  fetchRepoRefsForPackages: vi.fn(async () => ({})),
}))

mockNuxtImport('usePermalink', () => (_key: string, defaultValue: string) => ref(defaultValue))

vi.mock('vue-data-ui/vue-ui-xy', () => ({
  VueUiXy: {
    name: 'VueUiXy',
    render: () => null,
  },
}))

import TrendsChart from '~/components/Package/TrendsChart.vue'

describe('TrendsChart default range', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-19T10:00:00.000Z'))

    mockFetchPackageDownloadEvolution.mockReset().mockResolvedValue([])
    mockFetchNpmLatestDownloadsDay.mockReset().mockResolvedValue('2026-11-17')
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    vi.useRealTimers()
  })

  it('ends the stats chart 52-week range on the latest day npm has published', async () => {
    wrapper = await mountSuspended(TrendsChart, {
      props: {
        packageName: 'void',
        packageNames: ['void'],
        createdIso: null,
        defaultRange: '52-weeks',
        permalink: true,
      },
    })
    await flushPromises()

    expect((wrapper.find('#endDate').element as HTMLInputElement).value).toBe('2026-11-17')
    expect((wrapper.find('#startDate').element as HTMLInputElement).value).toBe('2025-11-19')
    expect(mockFetchPackageDownloadEvolution).toHaveBeenCalledWith(
      'void',
      null,
      expect.objectContaining({
        granularity: 'week',
        weeks: 52,
        startDate: '2025-11-19',
        endDate: '2026-11-17',
      }),
    )
  })

  it('uses the latest published day for the multi-package comparison range', async () => {
    wrapper = await mountSuspended(TrendsChart, {
      props: {
        packageNames: ['vue', 'react'],
        createdIso: null,
      },
    })
    await flushPromises()

    expect((wrapper.find('#endDate').element as HTMLInputElement).value).toBe('2026-11-17')
    expect((wrapper.find('#startDate').element as HTMLInputElement).value).toBe('2025-11-19')
  })

  it('falls back to yesterday when the latest published day cannot be fetched', async () => {
    mockFetchNpmLatestDownloadsDay.mockRejectedValueOnce(new Error('network error'))

    wrapper = await mountSuspended(TrendsChart, {
      props: {
        packageName: 'void',
        packageNames: ['void'],
        createdIso: null,
        defaultRange: '52-weeks',
        permalink: true,
      },
    })
    await flushPromises()

    expect((wrapper.find('#endDate').element as HTMLInputElement).value).toBe('2026-11-18')
    expect((wrapper.find('#startDate').element as HTMLInputElement).value).toBe('2025-11-20')
  })
})
