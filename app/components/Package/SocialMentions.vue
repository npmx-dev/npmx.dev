<script lang="ts" setup>
import type { PackageSocialMentionsCount } from '#shared/types/social'
import { packageSubjectRef, SOCIAL_MENTIONS_MAX } from '#shared/utils/constants'

const props = defineProps<{
  packageName: string
}>()

const compactNumberFormatter = useCompactNumberFormatter()

const {
  data: mentionsData,
  status,
  execute: fetchMentions,
} = useLazyFetch<PackageSocialMentionsCount>(() => `/api/social/mentions/${props.packageName}`, {
  default: () => ({ totalMentions: 0, isCapped: false }),
  server: false,
  immediate: false,
  watch: false,
})

// Client-only: this decorative stat should never block SSR.
if (import.meta.client) {
  watch(
    () => props.packageName,
    packageName => {
      if (packageName) fetchMentions()
    },
    { immediate: true },
  )
}

const totalMentions = computed(() => mentionsData.value?.totalMentions ?? 0)
const isCapped = computed(() => mentionsData.value?.isCapped ?? false)
const displayCount = computed(() =>
  isCapped.value
    ? `${SOCIAL_MENTIONS_MAX}+`
    : compactNumberFormatter.value.format(totalMentions.value),
)
const isLoading = computed(() => status.value === 'pending' || status.value === 'idle')
// Without this a failed lookup reads as a genuine zero.
const hasFailed = computed(() => status.value === 'error')
// Bluesky search matches post text, where the scheme is often left out, so
// search the bare host and path to cover both ways of writing the URL.
const searchQuery = computed(() => packageSubjectRef(props.packageName).replace(/^https?:\/\//, ''))
const searchUrl = computed(
  () => `https://bsky.app/search?q=${encodeURIComponent(searchQuery.value)}`,
)
const label = computed(() =>
  $t('package.social_mentions.label', { count: displayCount.value }, totalMentions.value),
)
const linkLabel = computed(() =>
  $t('package.social_mentions.link_label', { count: displayCount.value }, totalMentions.value),
)
</script>

<template>
  <TooltipApp
    v-if="!hasFailed"
    :text="$t('package.social_mentions.tooltip')"
    position="bottom"
    strategy="fixed"
    class="items-center"
  >
    <LinkBase
      variant="button-secondary"
      :to="searchUrl"
      :aria-label="isLoading ? $t('common.loading') : linkLabel"
      data-testid="social-mentions"
      class="min-w-[11rem] max-sm:min-w-0"
    >
      <span class="i-lucide:message-circle size-[1em]" aria-hidden="true" />
      <span class="relative inline-flex h-5 w-[6.5rem] items-center justify-center max-sm:w-7">
        <span v-if="!isLoading" class="max-sm:hidden">{{ label }}</span>
        <span v-if="!isLoading && totalMentions > 0" class="hidden max-sm:inline">
          {{ displayCount }}
        </span>
        <span
          v-else-if="isLoading"
          class="i-svg-spinners:ring-resize absolute inset-0 m-auto w-3 h-3"
          aria-hidden="true"
        />
      </span>
    </LinkBase>
  </TooltipApp>
</template>
