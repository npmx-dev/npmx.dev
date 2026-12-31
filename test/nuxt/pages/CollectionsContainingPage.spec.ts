import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vite-plus/test'
import { packageSubjectRef } from '#shared/utils/constants'
import CollectionsPage from '~/pages/collections/index.vue'
import { mockCollectionSummary } from '~/storybook/mocks/handlers/collections'

const getQuery = (event: { url: URL }) => Object.fromEntries(event.url.searchParams)

let failNextPage = true
registerEndpoint('/api/social/collections/containing', event => {
  if (getQuery(event).subject === packageSubjectRef('unlisted')) return { items: [] }
  if (!getQuery(event).cursor) {
    return { cursor: 'p2', items: [{ ...mockCollectionSummary, name: 'First page' }] }
  }
  if (failNextPage) throw createError({ status: 502 })
  return { items: [{ ...mockCollectionSummary, uri: 'at://x/y/z', name: 'Second page' }] }
})

describe('collections containing a package', () => {
  it('keeps loaded cards and offers a retry when Load more fails', async () => {
    const page = await mountSuspended(CollectionsPage, { route: '/collections?package=zod' })
    const loadMore = () => page.findAll('button').find(b => b.text().includes('Load more'))!

    await loadMore().trigger('click')
    await vi.waitFor(() => expect(page.find('[role="alert"]').exists()).toBe(true))
    expect(page.text()).toContain('First page')

    failNextPage = false
    await loadMore().trigger('click')
    await vi.waitFor(() => expect(page.text()).toContain('Second page'))
    expect(page.find('[role="alert"]').exists()).toBe(false)
  })

  it('explains an empty list, which the count can disagree with', async () => {
    const page = await mountSuspended(CollectionsPage, { route: '/collections?package=unlisted' })
    expect(page.text()).toContain('hidden by moderation')
  })
})
