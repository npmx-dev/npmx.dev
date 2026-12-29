<script setup lang="ts">
import type { ContributionKind, ActivityEntry } from '#shared/types/contributors'
import { CONTRIBUTION_KINDS, getPoints } from '#shared/utils/contributor-stats'

const { days, kind = null } = defineProps<{
  kind?: ContributionKind | null
  days: ActivityEntry[]
}>()

const segments = computed(() =>
  (kind ? [kind] : CONTRIBUTION_KINDS)
    .map(segmentKind => ({ kind: segmentKind, points: getPoints(days, segmentKind) }))
    .filter(({ points }) => points > 0),
)
</script>

<template>
  <div class="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
    <span
      v-for="segment in segments"
      :key="segment.kind"
      class="min-w-px"
      :class="KIND_BACKGROUND_CLASSES[segment.kind]"
      :style="{ flexBasis: 0, flexGrow: segment.points }"
    />
  </div>
</template>
