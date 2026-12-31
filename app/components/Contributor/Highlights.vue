<script setup lang="ts">
import type { ContributorHighlights, ActivityEntry } from '#shared/types/contributors'
import { getLongestStreak } from '#shared/utils/contributor-stats'

const { hasFailed, highlights, weeks } = defineProps<{
  hasFailed: boolean
  /** `null` while they are loading, or when that failed. */
  highlights: ContributorHighlights | null
  weeks: ActivityEntry[]
}>()

const emit = defineEmits<{ retry: [] }>()

const streak = computed(() => getLongestStreak(weeks))
</script>

<template>
  <dl class="m-0 space-y-6">
    <div>
      <dt class="mb-1 text-sm text-fg-muted">{{ $t('contributors.profile.first') }}</dt>
      <dd v-if="highlights" class="m-0">
        <LinkBase :to="highlights.first.url" class="break-words">
          {{ highlights.first.title ?? $t('contributors.profile.a_comment') }}
        </LinkBase>
        <p class="mt-1 text-sm text-fg-subtle">
          <DateTime :datetime="highlights.first.date" date-style="long" />
        </p>
      </dd>
      <dd v-else-if="hasFailed" class="m-0">
        <p class="mb-2 text-fg" role="alert">{{ $t('contributors.profile.first_error') }}</p>
        <ButtonBase size="sm" classicon="i-lucide:refresh-cw" @click="emit('retry')">
          {{ $t('common.try_again') }}
        </ButtonBase>
      </dd>
      <dd v-else class="m-0">
        <SkeletonBlock class="h-12 w-60 max-w-full" />
      </dd>
    </div>
    <div v-if="highlights?.mostLoved">
      <dt class="mb-1 text-sm text-fg-muted">{{ $t('contributors.profile.most_loved') }}</dt>
      <dd class="m-0">
        <LinkBase :to="highlights.mostLoved.url" class="break-words">
          {{ highlights.mostLoved.title ?? $t('contributors.profile.a_comment') }}
        </LinkBase>
        <p class="mt-1 text-sm text-fg-subtle">
          {{
            $t(
              'contributors.profile.reactions',
              { count: $n(highlights.mostLoved.reactions) },
              highlights.mostLoved.reactions,
            )
          }}
        </p>
      </dd>
    </div>
    <div>
      <dt class="mb-1 text-sm text-fg-muted">{{ $t('contributors.profile.active_weeks') }}</dt>
      <dd class="m-0 text-fg">
        {{ $t('contributors.profile.weeks', { count: $n(weeks.length) }, weeks.length) }}
        <p class="mt-1 text-sm text-fg-subtle">
          {{ $t('contributors.profile.streak', { count: $n(streak) }, streak) }}
        </p>
      </dd>
    </div>
  </dl>
</template>
