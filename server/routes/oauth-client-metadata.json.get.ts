import { defineHandler } from 'nuxt/server'
import { getOauthClientMetadata, loadJWKs } from '#server/utils/atproto/oauth'

export default defineHandler(async () => {
  const keyset = await loadJWKs()
  const pk = keyset?.findPrivateKey({ usage: 'sign' })
  return getOauthClientMetadata(pk?.alg)
})
