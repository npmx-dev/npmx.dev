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
// Search the exact npmx.dev URL to avoid noisy matches on package names like "react".
const searchUrl = computed(
  () => `https://bsky.app/search?q=${encodeURIComponent(packageSubjectRef(props.packageName))}`,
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
      classicon="i-lucide:message-circle"
      :to="searchUrl"
      :aria-label="isLoading ? $t('common.loading') : linkLabel"
      data-testid="social-mentions"
      class="min-w-[9.5rem]"
    >
      <span v-if="isLoading" class="i-svg-spinners:ring-resize w-3 h-3" aria-hidden="true" />
      <span v-else>{{ label }}</span>
    </LinkBase>
  </TooltipApp>
</template>
