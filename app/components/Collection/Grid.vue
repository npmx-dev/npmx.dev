<script setup lang="ts">
import type { BrowseCollection, CollectionSummary } from '#shared/types/social'

const {
  items,
  loading,
  skeletons = 6,
} = defineProps<{
  items: (CollectionSummary | BrowseCollection)[]
  /** Skeletons while there are no items yet, otherwise a busy Load more */
  loading: boolean
  error: boolean
  hasMore: boolean
  emptyText: string
  skeletons?: number
  headingLevel?: 2 | 3
}>()

const emit = defineEmits<{ loadMore: [] }>()

// The button is unmounted once the last page loads, so move focus to the first new card, unless
// the user has moved it elsewhere while waiting
const listRef = useTemplateRef('list')
let firstNewIndex = -1
let button: EventTarget | null = null
function loadMore(e: MouseEvent) {
  if (loading) return
  firstNewIndex = items.length
  button = e.currentTarget
  emit('loadMore')
}
watch(
  () => loading,
  async isLoading => {
    if (isLoading || firstNewIndex < 0) return
    const index = firstNewIndex
    firstNewIndex = -1
    // Runs before the re-render, so the button is still in the DOM to compare against
    if (document.activeElement !== button) return
    await nextTick()
    listRef.value?.children[index]?.querySelector('a')?.focus()
  },
)
</script>

<template>
  <div
    v-if="loading && items.length === 0"
    aria-busy="true"
    class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
  >
    <span class="sr-only">{{ $t('common.loading') }}</span>
    <SkeletonBlock v-for="i in skeletons" :key="i" class="h-32 rounded-lg" />
  </div>
  <p v-else-if="error && items.length === 0" role="alert" class="text-fg-muted">
    {{ $t('collections.load_error') }}
  </p>
  <p v-else-if="items.length === 0" class="text-fg-muted">{{ emptyText }}</p>
  <template v-else>
    <!-- role: Safari drops list semantics from list-style: none -->
    <ul
      ref="list"
      role="list"
      :aria-busy="loading || undefined"
      class="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2 lg:grid-cols-3"
    >
      <li v-for="collection in items" :key="collection.uri">
        <CollectionCard :collection :heading-level="headingLevel" />
      </li>
    </ul>
    <p v-if="error" role="alert" class="text-fg-muted">{{ $t('collections.load_error') }}</p>
    <!-- aria-disabled, not disabled: disabling the focused button would drop focus to <body> -->
    <ButtonBase
      v-if="hasMore"
      class="self-center"
      :class="{ 'opacity-40 cursor-not-allowed': loading }"
      :aria-disabled="loading || undefined"
      @click="loadMore"
    >
      {{ loading ? $t('common.loading_more') : $t('common.load_more') }}
    </ButtonBase>
  </template>
</template>
