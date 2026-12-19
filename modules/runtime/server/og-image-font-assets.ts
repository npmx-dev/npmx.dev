import type { RequestEvent } from 'nuxt/server'
import { useStorage } from 'nitro/storage'

export async function resolve(_event: RequestEvent, font: { src: string }): Promise<Buffer> {
  const data = await useStorage('assets:og-image-fonts').getItemRaw<Uint8Array>(font.src)
  if (!data) {
    throw new Error(`${font.src} is not bundled with the server`)
  }
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength)
}
