const SMALL_SIZE = 64
const LARGE_SIZE = 160
const SPRITES_PER_FRAME = 4

type AvatarSprite = HTMLCanvasElement | 'failed' | 'loading'

/** Kept between pages, so avatars are there right away when someone comes back. */
const sprites = import.meta.client ? new Map<string, AvatarSprite>() : null

/** Loads avatars on demand and keeps them as round sprites, which are cheap to draw every frame. */
export function useContributorAvatars(onLoad: () => void) {
  let isDisposed = false
  const decoded: { image: HTMLImageElement; key: string; size: number }[] = []

  // Only a few sprites per frame, so avatars that arrive together don't interrupt the animation.
  const { pause, resume } = useRafFn(
    () => {
      for (const { image, key, size } of decoded.splice(0, SPRITES_PER_FRAME)) {
        sprites?.set(key, createSprite(image, size) ?? 'failed')
      }
      if (decoded.length === 0) pause()
      onLoad()
    },
    { immediate: false },
  )

  function getSprite(id: number, diameter: number): HTMLCanvasElement | null {
    const large = getOrLoad(id, diameter > SMALL_SIZE ? LARGE_SIZE : SMALL_SIZE)
    if (large) return large

    const small = sprites?.get(getKey(id, SMALL_SIZE))
    return small instanceof HTMLCanvasElement ? small : null
  }

  function getOrLoad(id: number, size: number): HTMLCanvasElement | null {
    const key = getKey(id, size)
    const sprite = sprites?.get(key)
    if (sprite) return sprite instanceof HTMLCanvasElement ? sprite : null

    sprites?.set(key, 'loading')
    load(id, key, size)

    return null
  }

  async function load(id: number, key: string, size: number) {
    const image = new Image(size, size)
    image.src = getContributorAvatarUrl(id, size)
    try {
      await image.decode()
      decoded.push({ image, key, size })
      resume()
    } catch {
      if (!isDisposed) sprites?.set(key, 'failed')
    }
  }

  // The next page asks again for avatars that failed or are still on their way.
  onScopeDispose(() => {
    isDisposed = true
    for (const [key, sprite] of sprites ?? []) {
      if (typeof sprite === 'string') sprites?.delete(key)
    }
  })

  return { getSprite }
}

function getKey(id: number, size: number): string {
  return `${id}:${size}`
}

function createSprite(image: HTMLImageElement, size: number): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return null

  context.beginPath()
  context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
  context.clip()
  context.drawImage(image, 0, 0, size, size)

  return canvas
}
