import type { H3Event } from 'h3'

export async function resolve(_event: H3Event, font: { src: string }): Promise<Buffer> {
  const data = await useStorage('assets:og-image-fonts').getItemRaw<Uint8Array>(font.src)
  if (!data) {
    throw new Error(`${font.src} is not bundled with the server`)
  }
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength)
}
