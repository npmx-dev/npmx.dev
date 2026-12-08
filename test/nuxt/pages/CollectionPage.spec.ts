import { describe, expect, it, vi } from 'vite-plus/test'
import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import type { CollectionView } from '#shared/types/social'
import { PACKAGE_SUBJECT_REF } from '#shared/utils/constants'
import { mockCollection } from '~/storybook/mocks/handlers/collections'
import CollectionPage from '~/pages/collections/[identifier]/[rkey].vue'
import { metaToSearchResult } from '~/composables/npm/search-utils'

const { getPackagesByName } = vi.hoisted(() => ({ getPackagesByName: vi.fn() }))
mockNuxtImport('useAlgoliaSearch', () => () => ({ getPackagesByName }))

const names = Array.from({ length: 120 }, (_, i) => `pkg-${i + 1}`)
const collection: CollectionView = {
  ...mockCollection,
  itemCount: names.length,
  items: names.map(name => ({
    kind: 'package',
    subjectRef: PACKAGE_SUBJECT_REF(name),
    packageName: name,
  })),
}
registerEndpoint(
  `/api/social/collections/${collection.handle}/${collection.rkey}`,
  () => collection,
)

describe('collection page', () => {
  it('shows one page of items and looks up cards for that page only', async () => {
    getPackagesByName.mockResolvedValue({ objects: [] })
    const page = await mountSuspended(CollectionPage, {
      route: `/collections/${collection.handle}/${collection.rkey}?page=3`,
    })

    await vi.waitFor(() => expect(page.findAll('ol > li')).toHaveLength(20))
    expect(page.text()).toContain('pkg-101')
    expect(page.text()).not.toContain('pkg-100 ')
    expect(getPackagesByName).toHaveBeenLastCalledWith(names.slice(100))
    expect(page.find('[aria-current="page"]').text()).toBe('3')
  })

  it('shows placeholders with real names until cards load', async () => {
    let resolveCards!: (value: unknown) => void
    getPackagesByName.mockReturnValue(new Promise(resolve => (resolveCards = resolve)))
    const page = await mountSuspended(CollectionPage, {
      route: `/collections/${collection.handle}/${collection.rkey}`,
    })

    await vi.waitFor(() => expect(page.find('ol').attributes('aria-busy')).toBe('true'))
    expect(page.find('ol > li h2').text()).toBe('pkg-1')
    expect(page.find('article').exists()).toBe(false)

    const card = metaToSearchResult({
      name: 'pkg-1',
      version: '1.0.0',
      date: '2026-11-01T00:00:00.000Z',
      links: { npm: 'https://www.npmjs.com/package/pkg-1' },
    })
    resolveCards({ objects: [card] })
    await vi.waitFor(() => expect(page.find('ol').attributes('aria-busy')).toBeUndefined())
    expect(page.findAll('article')).toHaveLength(1)
    // Every item keeps a heading, card or not
    expect(page.findAll('ol > li h2')).toHaveLength(page.findAll('ol > li').length)
  })

  it('moves focus to the new page of items', async () => {
    getPackagesByName.mockResolvedValue({ objects: [] })
    const page = await mountSuspended(CollectionPage, {
      route: `/collections/${collection.handle}/${collection.rkey}`,
      attachTo: document.body,
    })

    await vi.waitFor(() => expect(page.findAll('ol > li')).toHaveLength(50))
    await page.find('nav button[aria-label="Next page"]').trigger('click')

    await vi.waitFor(() => expect(page.text()).toContain('pkg-51'))
    expect(useRoute().query.page).toBe('2')
    expect(document.activeElement).toBe(page.find('ol').element)
    page.unmount()
  })
})
