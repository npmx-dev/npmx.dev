import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError } from 'nuxt/server'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { ERROR_NEED_REAUTH } from '#shared/utils/constants'
import NewCollectionPage from '~/pages/collections/new.vue'

const { authRedirect } = vi.hoisted(() => ({ authRedirect: vi.fn() }))
vi.mock('~/utils/atproto/helpers', () => ({ authRedirect, handleAuthError: vi.fn() }))
mockNuxtImport('useAtproto', () => () => ({
  user: ref({ did: 'did:plc:alice', handle: 'alice.test' }),
  pending: ref(false),
}))

let checkAccess: () => unknown
registerEndpoint('/api/social/collections/write-access', () => checkAccess())

beforeEach(() => {
  vi.clearAllMocks()
})

describe('new collection page', () => {
  it.each([
    ['the session predates collections', { status: 403, message: ERROR_NEED_REAUTH }],
    ['the session has expired', { status: 401, message: 'expired' }],
  ])('asks before sending the user to sign in again when %s', async (_, error) => {
    checkAccess = () => {
      throw createError(error)
    }
    const page = await mountSuspended(NewCollectionPage, { route: '/collections/new' })
    await vi.waitFor(() => expect(page.text()).toContain('npmx needs your permission'))
    expect(page.find('form').exists()).toBe(false)
    expect(authRedirect).not.toHaveBeenCalled()

    await page.find('main button').trigger('click')
    expect(authRedirect).toHaveBeenCalledWith('alice.test', { redirectTo: '/collections/new' })
  })

  it('opens the editor once access is confirmed', async () => {
    checkAccess = () => ({ ok: true })
    const page = await mountSuspended(NewCollectionPage, { route: '/collections/new' })
    await vi.waitFor(() => expect(page.find('form').exists()).toBe(true))
  })
})
