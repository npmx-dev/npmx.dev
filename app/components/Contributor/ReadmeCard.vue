<script setup lang="ts">
import { NPMX_SITE } from '#shared/utils/constants'

const { login } = defineProps<{
  login: string
}>()

const cardPath = computed(() => `/api/contributor-stats/${login}/card.svg`)
const markdown = computed(
  () =>
    `[![${login} helps build npmx](${NPMX_SITE}${cardPath.value})](${NPMX_SITE}/contributors/${login})`,
)
</script>

<template>
  <div>
    <p class="mb-4 text-sm leading-relaxed text-fg-muted">
      {{ $t('contributors.profile.card_description') }}
    </p>
    <img
      :src="cardPath"
      :alt="$t('contributors.profile.card_alt', { name: login })"
      width="480"
      height="160"
      class="block h-auto w-full max-w-120"
      loading="lazy"
    />
    <ContributorCopyButton
      class="mt-4"
      icon="i-lucide:copy"
      :label="$t('contributors.profile.copy_card')"
      :text="markdown"
    />
  </div>
</template>
