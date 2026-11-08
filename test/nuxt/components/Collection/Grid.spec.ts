import { describe, expect, it } from 'vite-plus/test'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { CollectionSummary } from '#shared/types/social'
import CollectionCard from '~/components/Collection/Card.vue'
import CollectionGrid from '~/components/Collection/Grid.vue'

const collection = (rkey: string): CollectionSummary => ({
  uri: `at://did:plc:alice/dev.npmx.collection/${rkey}`,
  cid: `cid-${rkey}`,
  did: 'did:plc:alice',
  handle: 'alice.test',
  rkey,
  name: `Collection ${rkey}`,
  itemCount: 1,
  createdAt: '2026-11-01T00:00:00.000Z',
})

async function loadMore({ moveFocusAway }: { moveFocusAway: boolean }) {
  const props = {
    items: [collection('a')],
    pending: false,
    loadingMore: false,
    error: false,
    hasMore: true,
    emptyText: 'None',
  }
  const component = await mountSuspended(CollectionGrid, { props, attachTo: document.body })
  const button = component.find('button')
  ;(button.element as HTMLButtonElement).focus()
  await button.trigger('click')
  await component.setProps({ loadingMore: true })
  if (moveFocusAway) (button.element as HTMLButtonElement).blur()
  await component.setProps({ loadingMore: false, items: [collection('a'), collection('b')] })
  await nextTick()
  return component
}

describe('CollectionCard', () => {
  it('titles a collection whose name is blank', async () => {
    const component = await mountSuspended(CollectionCard, {
      props: { collection: { ...collection('a'), name: '  ' } },
    })
    expect(component.find('h3').text()).toBe('Untitled collection')
  })
})

describe('CollectionGrid', () => {
  it('moves focus from "load more" to the first new card', async () => {
    const component = await loadMore({ moveFocusAway: false })
    expect(document.activeElement?.tagName).toBe('A')
    expect(document.activeElement?.textContent).toContain('Collection b')
    component.unmount()
  })

  it('leaves focus alone if it moved while the page loaded', async () => {
    const component = await loadMore({ moveFocusAway: true })
    expect(document.activeElement).toBe(document.body)
    component.unmount()
  })
})
