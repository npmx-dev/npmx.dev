import type { H3Error, H3Event } from 'h3'
import { removeResponseHeader, send, setResponseHeader, setResponseStatus } from 'h3'
import { parseURL } from 'ufo'
import { OG_FALLBACK_IMAGE_PNG } from './og-image-fallback-image'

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

async function sendFallbackImage(
  event: H3Event,
  pathname: string,
  statusCode: number,
  message: string,
): Promise<void> {
  logRenderFailureOnce(pathname, statusCode, message)
  setResponseHeader(event, 'content-type', 'image/png')
  setResponseHeader(event, 'cache-control', OG_RENDER_FAILURE_CACHE_CONTROL)
  setResponseHeader(event, 'cdn-cache-control', OG_RENDER_FAILURE_CDN_CACHE_CONTROL)
  setResponseHeader(event, 'x-og-image-fallback', String(statusCode))
  setResponseStatus(event, 200, 'OK')
  await send(event, fallbackImage)
}

export async function handleOgImageError(error: H3Error, event: H3Event): Promise<void> {
  if (event.handled) return

  const pathname = parseURL(event.path).pathname
  if (!isOgImagePath(pathname)) return

  const statusCode = error.statusCode || 500
  removeResponseHeader(event, 'vary')

  if (isOgImageRenderFailure(pathname, statusCode)) {
    return sendFallbackImage(event, pathname, statusCode, error.message)
  }

  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setResponseHeader(event, 'x-content-type-options', 'nosniff')

  if (statusCode >= 400 && statusCode < 500 && statusCode !== 408) {
    // Vercel Edge Network caches 404/410 responses, not 400/403.
    const cacheControl = statusCode === 404 ? OG_NOT_FOUND_CACHE_CONTROL : OG_INVALID_CACHE_CONTROL
    setResponseHeader(event, 'cache-control', cacheControl)
    setResponseStatus(event, 404, 'Not Found')
    return send(event, 'Not Found')
  }

  setResponseHeader(event, 'cache-control', 'no-store')
  setResponseStatus(event, statusCode)
  return send(event, 'Error')
}

export default function ogImageErrorHandler(error: H3Error, event: H3Event): Promise<void> | void {
  if (import.meta.dev || import.meta.prerender) return
  return handleOgImageError(error, event)
}
