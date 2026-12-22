import { H3 } from 'nitro/h3'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

vi.mock('nuxt/server', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRuntimeConfig: () => ({ imageProxySecret: 'test-secret' }),
}))
vi.mock('#server/utils/image-proxy', () => ({
  isAllowedImageUrl: () => true,
  resolveAndValidateHost: async () => true,
  verifyImageUrl: () => true,
}))

import handler from '#server/api/registry/image-proxy/index.get'

const MAX_SIZE = 10 * 1024 * 1024
const request = () =>
  new Request(
    'http://localhost/api/registry/image-proxy?url=https%3A%2F%2Fexample.com%2Fimage.png&sig=test',
  )

afterEach(() => vi.unstubAllGlobals())

describe('image proxy response streaming', () => {
  it('streams an image exactly at the size limit without forwarding content-length', async () => {
    const bytes = new Uint8Array(MAX_SIZE).fill(42)
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(bytes, {
            headers: { 'content-type': 'image/png', 'content-length': String(MAX_SIZE) },
          }),
      ),
    )
    const response = await new H3().get('/**', handler).fetch(request())
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(response.headers.get('content-length')).toBeNull()
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes)
  })

  it('errors the body and cancels upstream when an undeclared stream exceeds the limit', async () => {
    const cancel = vi.fn()
    const upstream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array(64 * 1024))
      },
      cancel,
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(upstream, {
            headers: { 'content-type': 'image/png' },
          }),
      ),
    )
    const response = await new H3().get('/**', handler).fetch(request())
    const reader = response.body!.getReader()
    let received = 0
    await expect(
      (async () => {
        while (true) {
          const { done, value } = await reader.read()
          if (done) return
          received += value.byteLength
        }
      })(),
    ).rejects.toThrow('Image too large')
    expect(received).toBe(MAX_SIZE)
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledTimes(1))
  })
})
