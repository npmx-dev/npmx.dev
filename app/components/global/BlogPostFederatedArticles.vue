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
const showAll = shallowRef(false)
const articleLinks = useTemplateRef<HTMLAnchorElement[]>('articleLinks')

async function showRemainingArticles() {
  showAll.value = true
  await nextTick()
  // The button is gone, so focus moves to the first revealed article
  articleLinks.value?.[INITIAL_SHOW_COUNT]?.focus()
}
</script>

<template>
  <aside class="sm:-mx-6 sm:px-6 sm:-my-3 sm:py-3 sm:rounded-md">
    <h2 class="font-mono text-xl font-medium text-fg mt-0">
      {{ headline }}
    </h2>
    <div v-if="federatedArticles.length" class="flex flex-col">
      <a
        v-for="(article, index) in federatedArticles"
        v-show="showAll || index < INITIAL_SHOW_COUNT"
        :key="article.url"
        ref="articleLinks"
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
    </div>
    <div
      v-if="!showAll && federatedArticles.length > INITIAL_SHOW_COUNT"
      class="flex justify-center mt-6"
    >
      <ButtonBase @click="showRemainingArticles">
        {{ $t('i18n.show_more_keys', { count: federatedArticles.length - INITIAL_SHOW_COUNT }) }}
      </ButtonBase>
    </div>
  </aside>
</template>
