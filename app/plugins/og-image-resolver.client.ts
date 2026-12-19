interface HeadTag {
  tag: string
  props: Record<string, unknown>
}

function isImageMeta(tag: HeadTag): boolean {
  if (tag.tag !== 'meta') return false
  const name = tag.props.name
  // Drop twitter:image always (deadhead flags it, duplicates og:image).
  // Keep twitter:card / twitter:data / twitter:label and all og:image tags.
  return typeof name === 'string' && name === 'twitter:image'
}

export function dropResolverOgImageTags(tags: HeadTag[]): HeadTag[] {
  return tags.filter(tag => !isImageMeta(tag))
}

export default defineNuxtPlugin(nuxtApp => {
  if (import.meta.dev) return

  nuxtApp.vueApp.runWithContext(() => {
    injectHead().use({
      key: 'npmx:og-image-resolver',
      hooks: {
        'tags:afterResolve': ctx => {
          ctx.tags = dropResolverOgImageTags(ctx.tags as HeadTag[]) as typeof ctx.tags
        },
      },
    })
  })
})
