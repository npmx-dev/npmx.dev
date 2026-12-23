import { defineHandler } from 'nuxt/server'
import { OG_NOT_FOUND_CACHE_CONTROL } from './og-image-error-handler.ts'

export default defineHandler(
  () =>
    new Response('Not Found', {
      status: 404,
      statusText: 'Not Found',
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'x-content-type-options': 'nosniff',
        'cache-control': OG_NOT_FOUND_CACHE_CONTROL,
      },
    }),
)
