import type * as AtprotoLex from '@atproto/lex'
import { describe, expect, it, vi } from 'vite-plus/test'

const call = vi.hoisted(() => vi.fn())
vi.mock('@atproto/lex', async importOriginal => ({
  ...(await importOriginal<typeof AtprotoLex>()),
  Client: class {
    call = call
  },
}))
vi.mock('#server/utils/cache/adapter', () => ({
  getCacheAdapter: () => ({ get: async () => undefined, set: async () => {} }),
}))

const { IdentityUtils } = await import('#server/utils/atproto/utils/identity')

describe('IdentityUtils.getMiniDoc', () => {
  it('tells an account that does not exist from a failed lookup', async () => {
    call.mockRejectedValueOnce(Object.assign(new Error('no'), { error: 'InvalidRequest' }))
    await expect(new IdentityUtils().getMiniDoc('nope.test')).rejects.toMatchObject({ status: 404 })

    const down = new Error('down')
    call.mockRejectedValueOnce(down)
    await expect(new IdentityUtils().getMiniDoc('alice.test')).rejects.toBe(down)
  })
})
