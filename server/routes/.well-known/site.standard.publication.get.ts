import { defineHandler } from 'nuxt/server'
import { npmxPublicationRkey } from '#shared/utils/atproto'

export default defineHandler(async event => {
  event.res.headers.set('content-type', 'text/plain')
  return `at://${NPMX_DEV_DID}/site.standard.publication/${npmxPublicationRkey()}`
})
