/**
 * Give this page's HTML a CDN cache header. Only applied on the server, and only when the page
 * renders, so pages that end up on an error never leave a cacheable response behind.
 */
export function usePageCacheControl(cacheControl: string | undefined) {
  if (import.meta.server && cacheControl) {
    useResponseHeader('cache-control').value = cacheControl
  }
}
