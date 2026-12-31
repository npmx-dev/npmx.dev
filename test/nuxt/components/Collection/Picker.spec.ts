import type { OwnCollection } from '#shared/types/social'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  MAX_COLLECTION_ITEMS,
  packageSubjectRef,
  SESSION_HINT_COOKIE,
  SESSION_HINT_VALUE,
} from '#shared/utils/constants'
import CollectionPicker from '~/components/Collection/Picker.vue'

const DID = 'did:plc:alice'
const ZOD = packageSubjectRef('zod')

const own = (rkey: string, name: string, subjectRefs: string[]): OwnCollection => ({
  uri: `at://${DID}/dev.npmx.collection/${rkey}`,
  cid: `cid-${rkey}`,
  did: DID,
  handle: 'alice.test',
  rkey,
  name,
  itemCount: subjectRefs.length,
  createdAt: '2026-01-01T00:00:00.000Z',
  subjectRefs,
})

let collections: OwnCollection[] = []
const changeItems = vi.fn()
const create = vi.fn()

registerEndpoint('/api/auth/session', () => ({ did: DID, handle: 'alice.test' }))
registerEndpoint('/api/social/collections/mine', () => collections)
// The test fetch checks the encoded URL, but h3 v2 routes on the decoded path, so register both
for (const identifier of [DID, encodeURIComponent(DID)]) {
  registerEndpoint(`/api/social/collections/${identifier}/b/items`, {
    method: 'POST',
    handler: changeItems,
  })
}
registerEndpoint('/api/social/collections', { method: 'POST', handler: create })

// The client only asks for a session when the hint cookie says there is one
beforeEach(() => {
  document.cookie = `${SESSION_HINT_COOKIE}=${SESSION_HINT_VALUE}; Path=/`
})
afterEach(() => {
  document.cookie = `${SESSION_HINT_COOKIE}=; Path=/; Max-Age=0`
})

async function mountPicker(packages: string[]) {
  const component = await mountSuspended(CollectionPicker, { props: { packages } })
  await vi.waitFor(() => {
    for (const { name } of collections) expect(component.text()).toContain(name)
  })
  return component
}

const checkbox = (component: Awaited<ReturnType<typeof mountPicker>>, name: string) => {
  const label = component.findAll('label').find(l => l.text().includes(name))!
  return label.find<HTMLInputElement>('input[type="checkbox"]')
}

describe('CollectionPicker', () => {
  it('checks collections that already have the package and adds it to others', async () => {
    collections = [own('a', 'Validation', [ZOD]), own('b', 'Favorites', [])]
    changeItems.mockImplementation(() => ({ cid: 'cid-b2', subjectRefs: [ZOD] }))
    const fetchSpy = vi.spyOn(globalThis as unknown as { $fetch: typeof $fetch }, '$fetch')
    const component = await mountPicker(['zod'])

    expect(checkbox(component, 'Validation').element.checked).toBe(true)
    expect(checkbox(component, 'Favorites').element.checked).toBe(false)

    await checkbox(component, 'Favorites').setValue(true)

    // The item count comes from the response, so this proves the save went through
    await vi.waitFor(() => {
      const label = component.findAll('label').find(l => l.text().includes('Favorites'))!
      expect(label.text()).toContain('1 item')
    })
    expect(fetchSpy).toHaveBeenCalledWith(
      `/api/social/collections/${encodeURIComponent(DID)}/b/items`,
      { method: 'POST', body: { add: [ZOD] } },
    )
    fetchSpy.mockRestore()
    expect(checkbox(component, 'Favorites').element.checked).toBe(true)
  })

  it('puts the checkbox back and says so when a save fails', async () => {
    // No endpoint is registered for this collection's items, so the save fails
    collections = [own('unsaveable', 'Broken', [])]
    const component = await mountPicker(['zod'])

    await checkbox(component, 'Broken').setValue(true)

    await vi.waitFor(() => expect(component.find('[role="alert"]').exists()).toBe(true))
    expect(checkbox(component, 'Broken').element.checked).toBe(false)
  })

  it('shows a partial selection as indeterminate', async () => {
    collections = [own('a', 'Validation', [ZOD])]
    const component = await mountPicker(['zod', 'valibot'])
    expect(checkbox(component, 'Validation').element.indeterminate).toBe(true)
  })

  it('disables collections with no room left', async () => {
    collections = [
      own(
        'a',
        'Everything',
        Array.from({ length: MAX_COLLECTION_ITEMS }, (_, i) => packageSubjectRef(`pkg-${i}`)),
      ),
    ]
    const component = await mountPicker(['zod'])
    expect(checkbox(component, 'Everything').element.disabled).toBe(true)
    expect(component.text()).toContain('Full')
  })

  it('creates a new collection containing the packages', async () => {
    collections = [own('a', 'Validation', [])]
    create.mockImplementation(() => {
      collections = [...collections, own('c', 'Schema libs', [ZOD])]
      return { uri: collections[1]!.uri, cid: 'cid-c', did: DID, rkey: 'c' }
    })
    const component = await mountPicker(['zod'])

    await component.find('input[placeholder="Name"]').setValue('Schema libs')
    await component.find('form').trigger('submit')

    await vi.waitFor(() => expect(checkbox(component, 'Schema libs').element.checked).toBe(true))
    expect(create).toHaveBeenCalledOnce()
  })

  // Native maxlength counts UTF-16 code units, so it would cut 64 emoji off at 32
  it('limits new names by graphemes, not the browser', async () => {
    collections = []
    create.mockReset()
    create.mockImplementation(() => ({ uri: 'at://x', cid: 'c', did: DID, rkey: 'c' }))
    const component = await mountPicker(['zod'])
    const name = component.find('input[placeholder="Name"]')
    expect(name.attributes('maxlength')).toBeUndefined()

    await name.setValue('📦'.repeat(65))
    await component.find('form').trigger('submit')
    expect(component.find('[role="alert"]').text()).toContain('64')
    expect(create).not.toHaveBeenCalled()

    await name.setValue('📦'.repeat(64))
    await component.find('form').trigger('submit')
    await vi.waitFor(() => expect(create).toHaveBeenCalledOnce())
  })
})
