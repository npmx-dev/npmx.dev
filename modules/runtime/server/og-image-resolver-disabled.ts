import { defineEventHandler } from 'nuxt/server'
import { OG_NOT_FOUND_CACHE_CONTROL } from './og-image-error-handler.ts'

/** Resolver is disabled in production; keep these paths cheap and cacheable. */
export default defineEventHandler(
  () =>
    new Response('Not Found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': OG_NOT_FOUND_CACHE_CONTROL,
      },
    }),
)
