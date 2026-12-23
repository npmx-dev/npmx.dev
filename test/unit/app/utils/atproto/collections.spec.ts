import { afterAll, describe, expect, it, vi } from 'vite-plus/test'
import { appendUnseen, resolveSubjectRefInput } from '../../../../../app/utils/atproto/collections'
import { packageSubjectRef } from '../../../../../shared/utils/constants'

const item = (uri: string) => ({ uri })

describe('appendUnseen', () => {
  it('skips items already loaded or repeated within the page', () => {
    expect(appendUnseen([item('a'), item('b')], [item('b'), item('c'), item('c')])).toEqual([
      item('a'),
      item('b'),
      item('c'),
    ])
  })
})

describe('resolveSubjectRefInput', () => {
  const uri = 'at://did:plc:alice/dev.npmx.collection/3m5k5baifas2a'
  const collection = { uri, name: 'Parsers' }
  const $fetch = vi.fn(async () => collection)
  vi.stubGlobal('$fetch', $fetch)
  vi.stubGlobal('packageSubjectRef', packageSubjectRef)
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it.each([
    ['https://npmx.dev/package/vue', 'vue'],
    ['https://www.npmx.dev/package/vue/', 'vue'],
    ['https://npmx.dev/package/vue?activeTab=code#readme', 'vue'],
    ['https://npmx.dev/package/vue/v/3.5.0', 'vue'],
    ['https://npmx.dev/package/@nuxt/kit/versions', '@nuxt/kit'],
    ['https://npmx.dev/package/%40nuxt%2Fkit', '@nuxt/kit'],
  ])('takes the package from %s', async (url, name) => {
    expect(await resolveSubjectRefInput(url)).toEqual({ subjectRef: packageSubjectRef(name) })
  })

  it.each([
    'https://npmx.dev/collections/alice.test/3m5k5baifas2a?page=2',
    'https://npmx.dev/collections/did%3Aplc%3Aalice/3m5k5baifas2a',
  ])('looks up the collection at %s', async url => {
    expect(await resolveSubjectRefInput(url)).toEqual({ subjectRef: uri, collection })
    expect($fetch).toHaveBeenLastCalledWith(expect.not.stringContaining('%25'))
  })

  it.each([
    'https://example.com/package/vue',
    'https://notnpmx.dev/package/vue',
    'https://npmx.dev/package/%E0%A4%A',
    'https://npmx.dev/collections/new?from=did:plc:alice/3m5k5baifas2a',
    'at://alice.test/dev.npmx.collection/3m5k5baifas2a',
  ])('rejects %s', async input => {
    expect(await resolveSubjectRefInput(input)).toBeNull()
  })
})
