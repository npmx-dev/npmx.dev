<script setup lang="ts">
import type { ResolvedAuthor } from '#shared/schemas/blog'
import type { FederatedArticleInput } from '#shared/types/blog-post'

defineProps<{
  article: Omit<FederatedArticleInput, 'authorHandle'> & {
    author: Pick<ResolvedAuthor, 'name' | 'blueskyHandle' | 'avatar' | 'profileUrl'>
  }
}>()
</script>

<template>
  <a
    :href="article.url"
    target="_blank"
    rel="noopener noreferrer"
    class="group flex items-center gap-6 py-6 first:(pt-0 border-t-0) border-t border-border no-underline hover:no-underline"
  >
    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-3 text-sm text-fg-subtle font-mono font-normal">
        <AuthorAvatar :author="article.author" size="sm" />
        {{ article.author.name }}
      </div>
      <p
        class="font-mono text-lg font-medium text-fg leading-snug mt-3 mb-1.5 group-hover:underline"
      >
        {{ article.title }}
      </p>
      <p class="text-fg-muted font-normal leading-relaxed line-clamp-2 m-0">
        {{ article.description }}
      </p>
    </div>
    <span
      class="i-lucide:arrow-up-right rtl-flip w-4 h-4 text-fg-subtle group-hover:text-fg transition-colors shrink-0"
      aria-hidden="true"
    />
  </a>
</template>
