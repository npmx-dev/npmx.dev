import { defineHandler } from 'nuxt/server'
import { loadJWKs } from '#server/utils/atproto/oauth'

export default defineHandler(async () => {
  const keys = await loadJWKs()
  if (!keys) {
    console.error('Failed to load JWKs. May not be set')
    return []
  }

  return keys.publicJwks
})
