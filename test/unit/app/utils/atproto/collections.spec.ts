import { describe, expect, it } from 'vite-plus/test'
import { appendUnseen } from '../../../../../app/utils/atproto/collections'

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
