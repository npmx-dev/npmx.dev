import type { RequestEvent } from 'nuxt/server'
import { describe, expect, it, vi } from 'vite-plus/test'

const { geist, useKV } = vi.hoisted(() => {
  const geistBytes = new Uint8Array([0x77, 0x4f, 0x46, 0x32])
  const getItemRaw = vi.fn(async (key: string) =>
    key === '/_nuxt/fonts/geist.woff2' ? geistBytes : null,
  )
  return { geist: geistBytes, useKV: vi.fn((_base: string) => ({ getItemRaw })) }
})

vi.mock('nitro/kv', () => ({ useKV }))

const { resolve } = await import('../../../modules/runtime/server/og-image-font-assets')

describe('OG image font assets', () => {
  const event = {} as RequestEvent

  it('reads fonts from the bundled server assets', async () => {
    const data = await resolve(event, { src: '/_nuxt/fonts/geist.woff2' })

    expect(useKV).toHaveBeenCalledWith('assets:og-image-fonts')
    expect(data).toEqual(Buffer.from(geist))
  })

  it('rejects fonts that are not bundled', async () => {
    await expect(resolve(event, { src: '/_og-static-fonts/inter-400-latin.ttf' })).rejects.toThrow(
      '/_og-static-fonts/inter-400-latin.ttf is not bundled with the server',
    )
  })
})
