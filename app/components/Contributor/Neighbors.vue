<script setup lang="ts">
import type { ContributorNeighbor } from '#shared/types/contributors'

const { next, previous } = defineProps<{
  next: ContributorNeighbor | null
  previous: ContributorNeighbor | null
}>()
</script>

<template>
  <nav
    :aria-label="$t('contributors.profile.neighbors')"
    class="flex justify-between gap-6 border-t border-border pt-6"
  >
    <NuxtLink
      v-if="previous"
      :to="{ name: 'contributors-username', params: { username: previous.login } }"
      prefetch-on="interaction"
      class="group flex min-w-0 items-center gap-3 rounded no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span class="i-lucide:arrow-left rtl-flip size-4 shrink-0 text-fg-muted" aria-hidden="true" />
      <ContributorAvatar :id="previous.id" :size="32" />
      <span class="min-w-0">
        <span class="block text-xs text-fg-muted">#{{ $n(previous.rank) }}</span>
        <span
          class="block truncate font-mono text-sm text-fg transition-colors duration-150 group-hover:text-accent"
          >{{ previous.login }}</span
        >
      </span>
    </NuxtLink>
    <NuxtLink
      v-if="next"
      :to="{ name: 'contributors-username', params: { username: next.login } }"
      prefetch-on="interaction"
      class="group ms-auto flex min-w-0 items-center gap-3 rounded text-end no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span class="min-w-0">
        <span class="block text-xs text-fg-muted">#{{ $n(next.rank) }}</span>
        <span
          class="block truncate font-mono text-sm text-fg transition-colors duration-150 group-hover:text-accent"
          >{{ next.login }}</span
        >
      </span>
      <ContributorAvatar :id="next.id" :size="32" />
      <span
        class="i-lucide:arrow-right rtl-flip size-4 shrink-0 text-fg-muted"
        aria-hidden="true"
      />
    </NuxtLink>
  </nav>
</template>
