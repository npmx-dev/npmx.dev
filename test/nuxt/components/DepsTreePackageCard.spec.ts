import { describe, expect, it, vi } from 'vite-plus/test'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import DepsTreePackageCard from '~/components/DepsTree/PackageCard.vue'
import { buildDependencyTree } from '~/utils/dependency-tree'

function createNode(name: string, nonRegistry = false) {
  const nodes = buildDependencyTree('my-app', [], new Map())
  return {
    ...nodes[0]!,
    id: name,
    name,
    status: nonRegistry ? ('non-registry' as const) : ('resolved' as const),
    parent: nodes[0]!,
    depth: 1,
  }
}

describe('DepsTreePackageCard description', () => {
  it('loads the description of a scoped registry package', async () => {
    registerEndpoint('/api/registry/package-meta/@card-test%2Fpkg', () => ({
      description: 'A `tiny` package',
    }))
    const wrapper = await mountSuspended(DepsTreePackageCard, {
      props: { node: createNode('@card-test/pkg') },
    })
    await vi.waitFor(() => expect(wrapper.text()).toContain('A tiny package'))
    expect(wrapper.find('.animate-skeleton-pulse').exists()).toBe(false)
  })

  it('hides the placeholder when the description cannot be loaded', async () => {
    registerEndpoint('/api/registry/package-meta/card-test-failed', () => {
      throw createError({ statusCode: 404 })
    })
    const wrapper = await mountSuspended(DepsTreePackageCard, {
      props: { node: createNode('card-test-failed') },
    })
    await vi.waitFor(() => expect(wrapper.find('.animate-skeleton-pulse').exists()).toBe(false))
  })

  it('does not request packages outside the registry', async () => {
    const onRequest = vi.fn(() => ({ description: 'Unrelated' }))
    registerEndpoint('/api/registry/package-meta/card-test-local', onRequest)
    const wrapper = await mountSuspended(DepsTreePackageCard, {
      props: { node: createNode('card-test-local', true) },
    })
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(onRequest).not.toHaveBeenCalled()
    expect(wrapper.find('.animate-skeleton-pulse').exists()).toBe(false)
  })
})
