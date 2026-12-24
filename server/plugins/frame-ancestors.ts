import { definePlugin } from 'nitro'
import { FRAME_ANCESTORS_CSP } from '#shared/utils/constants'

export default definePlugin(nitroApp => {
  nitroApp.hooks.hook('response', res => {
    if (!res.headers.has('content-security-policy')) {
      res.headers.set('content-security-policy', FRAME_ANCESTORS_CSP)
    }
  })
})
