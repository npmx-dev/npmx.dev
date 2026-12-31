<script setup lang="ts">
import type { ContributionCounts } from '#shared/types/contributors'
import { SCORE_RULES } from '#shared/utils/contributor-stats'

const { counts } = defineProps<{
  counts: ContributionCounts
}>()

const { countLabels } = useContributionLabels()

const rows = computed(() =>
  SCORE_RULES.map(({ count, kind, points }) => ({
    amount: counts[count],
    count,
    kind,
    points,
    total: counts[count] * points,
  }))
    .filter(({ amount }) => amount > 0)
    .sort((a, b) => b.total - a.total),
)
const maxTotal = computed(() => rows.value[0]?.total ?? 1)
</script>

<template>
  <dl class="m-0 space-y-4">
    <div v-for="row in rows" :key="row.count" class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
      <dt class="text-fg">{{ countLabels[row.count] }}</dt>
      <dd class="m-0 text-sm text-fg-muted tabular-nums">
        {{ $n(row.amount) }} × {{ $n(row.points) }} =
        <span class="font-mono text-base text-fg">{{ $n(row.total) }}</span>
      </dd>
      <dd class="col-span-2 m-0 h-1.5" aria-hidden="true">
        <span
          class="block h-full min-w-1 rounded-full"
          :class="
            row.kind ? KIND_BACKGROUND_CLASSES[row.kind] : 'bg-fg-subtle forced-color-adjust-none'
          "
          :style="{ width: `${(row.total / maxTotal) * 100}%` }"
        />
      </dd>
    </div>
  </dl>
</template>
