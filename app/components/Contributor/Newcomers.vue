<script setup lang="ts">
import type { ContributorStats } from '#shared/types/contributors'

const { newcomers } = defineProps<{
  newcomers: ContributorStats[]
}>()

const MAX_AVATARS = 24

const visibleNewcomers = computed(() => newcomers.slice(0, MAX_AVATARS))
</script>

<template>
  <div>
    <p class="mb-4 text-sm leading-relaxed text-fg-muted">
      {{
        $t('contributors.newcomers.description', { count: $n(newcomers.length) }, newcomers.length)
      }}
    </p>
    <ul class="m-0 flex list-none flex-wrap gap-2 p-0">
      <li v-for="contributor in visibleNewcomers" :key="contributor.id">
        <TooltipApp :text="contributor.login" position="top">
          <NuxtLink
            :to="{ name: 'contributors-username', params: { username: contributor.login } }"
            :aria-label="contributor.login"
            prefetch-on="interaction"
            class="block rounded-full ring-offset-2 ring-offset-bg transition-shadow duration-150 hover:ring-2 hover:ring-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ContributorAvatar :id="contributor.id" :size="40" />
          </NuxtLink>
        </TooltipApp>
      </li>
    </ul>
  </div>
</template>
