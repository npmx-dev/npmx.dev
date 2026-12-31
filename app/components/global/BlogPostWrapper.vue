<script setup lang="ts">
import type { RawBlogPostFrontmatter } from '#shared/schemas/blog'
import { defineLink } from '@unhead/vue'
import { posts } from '#blog/posts'
import { generateBlogTID } from '#shared/utils/atproto'

const props = defineProps<{
  frontmatter: RawBlogPostFrontmatter
}>()

const post = computed(() => posts.find(p => p.slug === props.frontmatter.slug))

useSeoMeta({
  title: props.frontmatter.title,
  description: props.frontmatter.description || props.frontmatter.excerpt,
  ogTitle: props.frontmatter.title,
  ogDescription: props.frontmatter.description || props.frontmatter.excerpt,
  ogType: 'article',
  ogImage: props.frontmatter.image,
  ...(props.frontmatter.draft ? { robots: 'noindex, nofollow' } : {}),
})

useHead({
  link: [
    defineLink({
      rel: 'site.standard.document',
      href: `at://${NPMX_DEV_DID}/site.standard.document/${generateBlogTID(props.frontmatter.date, props.frontmatter.slug)}`,
    }),
  ],
})

if (!props.frontmatter.image) {
  defineOgImage(
    'BlogPost.takumi',
    {
      title: props.frontmatter.title,
      authors: post.value?.authors ?? [],
      date: props.frontmatter.date,
    },
    { alt: `Blog post: ${props.frontmatter.title}` },
  )
}

const slug = computed(() => props.frontmatter.slug)

// Use Constellation to find the Bluesky post linking to this blog post
const { data: blueskyLink } = await useBlogPostBlueskyLink(slug)
const blueskyPostUri = computed(() => blueskyLink.value?.postUri ?? null)
</script>

<template>
  <main class="container w-full py-8">
    <div
      v-if="frontmatter.draft"
      class="max-w-prose mx-auto mb-8 px-4 py-3 rounded-md border border-badge-orange/30 bg-badge-orange/5"
    >
      <div class="flex items-center gap-2 text-badge-orange">
        <span class="i-lucide:file-edit w-4 h-4 shrink-0" aria-hidden="true" />
        <span class="text-sm font-medium">
          {{ $t('blog.draft_banner') }}
        </span>
      </div>
    </div>
    <div v-if="post?.authors" class="mb-12 max-w-prose mx-auto">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <AuthorList :authors="post.authors" variant="expanded" />
      </div>
    </div>
    <article class="max-w-prose mx-auto prose dark:prose-invert">
      <div class="text-sm text-fg-muted font-mono mb-4">
        <DateTime :datetime="frontmatter.date" year="numeric" month="short" day="numeric" />
      </div>
      <slot />
    </article>

    <!--
      - Only renders if Constellation found a Bluesky post linking to this slug
      - Cached API route avoids rate limits during build
    -->
    <LazyBlueskyComments v-if="blueskyPostUri" :post-uri="blueskyPostUri" />
  </main>
</template>

<style scoped>
:deep(.markdown-body) {
  @apply prose dark:prose-invert;
}

:deep(.prose a:not(.not-prose a):not([class*='no-underline'])) {
  text-decoration: underline;
  text-underline-offset: 0.2rem;
  text-decoration-thickness: 1px;
  text-decoration-color: var(--fg-subtle);
  transition:
    text-decoration-color 0.2s,
    color 0.2s;
}

:deep(.prose a:not(.not-prose a):not([class*='no-underline']):hover) {
  text-decoration-color: var(--fg);
  color: var(--fg);
}

/* Use the theme border instead of the typography preset's blue-gray */
:deep(.prose hr) {
  border-color: var(--border);
}

/* Inline code gets the same chip as inline code in READMEs, instead of the
   typography preset's bold text wrapped in literal backticks */
:deep(.prose :not(pre) > code) {
  @apply font-mono;
  font-size: 0.875em;
  font-weight: 400;
  background: var(--bg-muted);
  padding: 0.2em 0.4em;
  border-radius: 4px;
  border: 1px solid var(--border);
}

:deep(.prose :not(pre) > code)::before,
:deep(.prose :not(pre) > code)::after {
  content: none;
}

/* A link that is only a code chip: a dashed border marks it as a link (like in the
   Nuxt docs), so the underline would just run through the chip */
:deep(.prose a:not(.not-prose a):not([class*='no-underline']):has(> code:only-child)) {
  text-decoration: none;
}

:deep(.prose a > code) {
  border-style: dashed;
  border-color: var(--fg-subtle);
  transition:
    border-color 0.2s,
    color 0.2s;
}

:deep(.prose a:hover > code),
:deep(.prose a:focus-visible > code) {
  border-color: var(--accent);
  color: var(--accent);
}
</style>
