import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { packageSubjectRef } from '#shared/utils/constants'
import CollectionEditor from '~/components/Collection/Editor.vue'
import PackageTypeahead from '~/components/Package/Typeahead.vue'

const $fetch = vi.fn().mockResolvedValue({ objects: [], total: 0, time: '' })
vi.stubGlobal('$fetch', $fetch)

describe('CollectionEditor', () => {
  it('says why a collection from another app cannot be saved yet', async () => {
    const component = await mountSuspended(CollectionEditor, {
      props: {
        initial: {
          name: 'From elsewhere',
          items: [
            {
              kind: 'package',
              subjectRef: packageSubjectRef('zod'),
              packageName: 'zod',
            },
            { kind: 'unknown', subjectRef: 'https://example.com/thing' },
          ],
        },
      },
    })
    expect(component.find('[role="alert"]').exists()).toBe(false)
    expect(component.text()).toContain('Not recognized')

    await component.find('form').trigger('submit')

    expect(component.emitted('submit')).toBeUndefined()
    expect(component.find('[role="alert"]').text()).toContain('Remove the items marked')

    const removeButtons = component.findAll('button[aria-label^="Remove"]')
    await removeButtons[1]!.trigger('click')
    expect(component.find('[role="alert"]').exists()).toBe(false)

    await component.find('form').trigger('submit')
    expect(component.emitted('submit')).toHaveLength(1)
  })

  // Native maxlength counts UTF-16 code units, so it would cut 64 emoji off at 32
  it('lets the schema, not the browser, limit text length', async () => {
    const component = await mountSuspended(CollectionEditor)
    expect(component.find('input[maxlength]').exists()).toBe(false)

    const name = component.find('input')
    await name.setValue('📦'.repeat(64))
    await component.find('form').trigger('submit')
    expect(component.emitted('submit')?.[0]?.[0]).toMatchObject({ name: '📦'.repeat(64) })

    await name.setValue('📦'.repeat(65))
    await component.find('form').trigger('submit')
    expect(component.emitted('submit')).toHaveLength(1)
    expect(component.find('[role="alert"]').text()).toContain('64')
  })

  it('points to the note that is too long', async () => {
    const item = (packageName: string, note: string) =>
      ({ kind: 'package', subjectRef: packageSubjectRef(packageName), packageName, note }) as const
    const component = await mountSuspended(CollectionEditor, {
      props: { initial: { name: 'x', items: [item('zod', 'ok'), item('vue', 'a'.repeat(141))] } },
      attachTo: document.body,
    })
    await component.find('form').trigger('submit')
    await flushPromises()

    expect(component.find('[role="alert"]').text()).toContain('Shorten the note for vue')
    const invalid = component.findAll('[aria-invalid="true"]')
    expect(invalid.map(input => input.attributes('aria-label'))).toEqual(['Note for vue'])
    expect(document.activeElement).toBe(invalid[0]!.element)
    component.unmount()
  })

  it('says a package typed again is already in the collection', async () => {
    const zod = packageSubjectRef('zod')
    const component = await mountSuspended(CollectionEditor, {
      props: {
        initial: { name: 'x', items: [{ kind: 'package', subjectRef: zod, packageName: 'zod' }] },
      },
    })
    component.findComponent(PackageTypeahead).vm.$emit('submit', 'zod', false)
    await flushPromises()

    expect(component.find('[role="alert"]').exists()).toBe(false)
    expect(component.findAll('ol > li')).toHaveLength(1)
  })

  it('waits for a pasted link before saving, and keeps what was typed meanwhile', async () => {
    const link = 'https://npmx.dev/collections/alice.test/3m5k5baifas2a'
    const uri = 'at://did:plc:alice/dev.npmx.collection/3m5k5baifas2a'
    const component = await mountSuspended(CollectionEditor, {
      props: { initial: { name: 'x', items: [] } },
    })
    let resolveLink!: (value: unknown) => void
    $fetch.mockImplementation(async (url: string) =>
      url.startsWith('/api/social/collections/')
        ? new Promise(resolve => (resolveLink = resolve))
        : { objects: [], total: 0, time: '' },
    )

    const typeahead = component.findComponent(PackageTypeahead)
    typeahead.vm.$emit('update:query', link)
    typeahead.vm.$emit('submit', link, false)
    await flushPromises()
    typeahead.vm.$emit('update:query', 'reac')
    await component.find('form').trigger('submit')
    expect(component.emitted('submit')).toBeUndefined()

    resolveLink({ uri, name: 'Parsers' })
    await flushPromises()
    expect(component.emitted('submit')?.[0]?.[0]).toMatchObject({ items: [{ subjectRef: uri }] })
    expect(component.find('ol').text()).toContain('Parsers')
    expect(typeahead.props('query')).toBe('reac')
  })

  it('freezes while saving, then gives focus back if that fails', async () => {
    const component = await mountSuspended(CollectionEditor, { attachTo: document.body })
    await component.setProps({ pending: true })
    expect(component.find('form').attributes('inert')).toBeDefined()

    await component.setProps({ pending: false })
    await flushPromises()
    expect(component.find('form').attributes('inert')).toBeUndefined()
    expect(document.activeElement).toBe(component.find('button[type="submit"]').element)
    component.unmount()
  })
})
