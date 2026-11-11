import { describe, expect, it, vi } from 'vite-plus/test'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { metaToSearchResult } from '~/composables/npm/search-utils'

const { getPackagesByName } = vi.hoisted(() => ({ getPackagesByName: vi.fn() }))
mockNuxtImport('useAlgoliaSearch', () => () => ({ getPackagesByName }))

describe('usePackagesByName', () => {
  it('uses Algolia even when npm is the search provider', async () => {
    const vue = metaToSearchResult({
      name: 'vue',
      version: '3.5.0',
      date: '2026-11-01T00:00:00.000Z',
      links: { npm: 'https://www.npmjs.com/package/vue' },
    })
    getPackagesByName.mockResolvedValue({ objects: [vue] })
    const { settings } = useSettings()
    settings.value.searchProvider = 'npm'

    let data!: ReturnType<typeof usePackagesByName>['data']
    await mountSuspended(
      defineComponent({
        setup() {
          data = usePackagesByName(['vue', 'not-indexed']).data
          return () => null
        },
      }),
    )

    await vi.waitFor(() => expect([...data.value.keys()]).toEqual(['vue']))
    expect(getPackagesByName).toHaveBeenCalledWith(['vue', 'not-indexed'])
  })
})
