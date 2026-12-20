<script setup lang="ts">
import type { FederatedArticleInput } from '#shared/types/blog-post'
import type { Author } from '#shared/schemas/blog'
import type { AtIdentifierString } from '@atproto/lex'

const props = defineProps<{
  headline: string
  articles: FederatedArticleInput[]
}>()

// Prepare authors list for the composable
const authors = computed<Author[]>(() =>
  props.articles.map(article => ({
    name: article.authorHandle,
    blueskyHandle: article.authorHandle as AtIdentifierString,
  })),
)

// Fetch author profiles for avatars
const { resolvedAuthors } = useBlueskyAuthorProfiles(authors.value)

// Merge the input data with the fetched avatars
const federatedArticles = computed(() => {
  return props.articles.map((article, index) => {
    const profile = resolvedAuthors.value[index]

    return {
      url: article.url,
      title: article.title,
      description: article.description,
      authorHandle: article.authorHandle,
      author: {
        name: profile?.name || article.authorHandle,
        blueskyHandle: article.authorHandle as AtIdentifierString,
        avatar: profile?.avatar || null,
        profileUrl: profile?.profileUrl || null,
      },
    }
  })
})

const INITIAL_SHOW_COUNT = 6

const visibleArticles = computed(() => federatedArticles.value.slice(0, INITIAL_SHOW_COUNT))
const collapsedArticles = computed(() => federatedArticles.value.slice(INITIAL_SHOW_COUNT))
</script>

<template>
  <aside class="sm:-mx-6 sm:px-6 sm:-my-3 sm:py-3 sm:rounded-md">
    <h2 class="font-mono text-xl font-medium text-fg mt-0">
      {{ headline }}
    </h2>
    <div v-if="visibleArticles.length">
      <BlogPostFederatedArticle
        v-for="article in visibleArticles"
        :key="article.url"
        :article="article"
      />
    </div>
    <details v-if="collapsedArticles.length" class="group/more">
      <summary
        class="list-none [&::-webkit-details-marker]:hidden w-fit mx-auto mt-6 group-open/more:hidden px-4 py-2 font-mono text-sm text-fg border border-border-elevated/60 rounded-md cursor-pointer transition-colors duration-200 hover:bg-bg-elevated focus-visible:bg-bg-elevated"
      >
        {{ $t('i18n.show_more_keys', { count: collapsedArticles.length }) }}
      </summary>
      <BlogPostFederatedArticle
        v-for="article in collapsedArticles"
        :key="article.url"
        :article="article"
      />
    </details>
  </aside>
</template>
