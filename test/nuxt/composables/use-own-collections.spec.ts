import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { expect, it, vi } from 'vite-plus/test'

const { fetchOwnCollections } = vi.hoisted(() => ({ fetchOwnCollections: vi.fn() }))
vi.mock('~/utils/atproto/collections', () => ({ fetchOwnCollections }))
mockNuxtImport('useAtproto', () => () => ({ user: ref({ did: 'did:plc:alice' }) }))

it('ignores an older request that resolves last', async () => {
  const resolvers: ((items: unknown[]) => void)[] = []
  fetchOwnCollections.mockImplementation(() => new Promise(resolve => resolvers.push(resolve)))
  const { collections, status, load } = useOwnCollections()
  const older = load()
  const newer = load({ force: true })

  resolvers[1]!([{ name: 'new' }])
  await newer
  resolvers[0]!([{ name: 'old' }])
  await older

  expect(collections.value).toEqual([{ name: 'new' }])
  expect(status.value).toBe('idle')
})
