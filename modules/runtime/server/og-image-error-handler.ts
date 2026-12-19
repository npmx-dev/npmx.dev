import type { H3Error, H3Event } from 'nitro/h3'
import { OG_FALLBACK_IMAGE_PNG } from './og-image-fallback-image.ts'

export const OG_INVALID_CACHE_CONTROL = 'public, max-age=3600, s-maxage=3600'
export const OG_NOT_FOUND_CACHE_CONTROL = 'public, max-age=300, s-maxage=300'
export const OG_RENDER_FAILURE_CACHE_CONTROL = 'public, max-age=300, s-maxage=300'
export const OG_RENDER_FAILURE_CDN_CACHE_CONTROL = 'max-age=300'

const fallbackImage = Buffer.from(OG_FALLBACK_IMAGE_PNG, 'base64')
const OG_DYNAMIC_IMAGE_PATH_RE = /^\/_og\/d\//
const MAX_LOGGED_RENDER_FAILURES = 100
const loggedRenderFailures = new Set<string>()

export function isOgImagePath(pathname: string): boolean {
  return pathname === '/_og' || pathname.startsWith('/_og/')
}

export function isOgImageRenderFailure(pathname: string, statusCode: number): boolean {
  return OG_DYNAMIC_IMAGE_PATH_RE.test(pathname) && (statusCode >= 500 || statusCode === 408)
}

function logRenderFailureOnce(pathname: string, statusCode: number, message: string) {
  const key = `${statusCode} ${pathname}`
  if (loggedRenderFailures.has(key)) return
  if (loggedRenderFailures.size >= MAX_LOGGED_RENDER_FAILURES) loggedRenderFailures.clear()
  loggedRenderFailures.add(key)
  console.error(
    `[og-image-error-handler] served the fallback image for ${statusCode} ${pathname}: ${message}`,
  )
}

function fallbackImageResponse(pathname: string, statusCode: number, message: string): Response {
  logRenderFailureOnce(pathname, statusCode, message)
  return new Response(fallbackImage, {
    status: 200,
    headers: {
      'content-type': 'image/png',
      'cache-control': OG_RENDER_FAILURE_CACHE_CONTROL,
      'cdn-cache-control': OG_RENDER_FAILURE_CDN_CACHE_CONTROL,
      'x-og-image-fallback': String(statusCode),
    },
  })
}

function textResponse(body: string, status: number, cacheControl: string): Response {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'cache-control': cacheControl,
    },
  })
}

export async function handleOgImageError(
  error: H3Error,
  event: H3Event,
): Promise<Response | undefined> {
  const pathname = event.url.pathname
  if (!isOgImagePath(pathname)) return

  const statusCode = error.status || 500

  if (isOgImageRenderFailure(pathname, statusCode)) {
    return fallbackImageResponse(pathname, statusCode, error.message)
  }

  if (statusCode >= 400 && statusCode < 500 && statusCode !== 408) {
    // Vercel Edge Network caches 404/410 responses, not 400/403.
    const cacheControl = statusCode === 404 ? OG_NOT_FOUND_CACHE_CONTROL : OG_INVALID_CACHE_CONTROL
    return textResponse('Not Found', 404, cacheControl)
  }

  return textResponse('Error', statusCode, 'no-store')
}

export default function ogImageErrorHandler(
  error: H3Error,
  event: H3Event,
): Promise<Response | undefined> | undefined {
  if (import.meta.dev || import.meta.prerender) return
  return handleOgImageError(error, event)
}
