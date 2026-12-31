<script setup lang="ts">
import type { ContributorsOverview } from '#shared/types/contributors'

const { day, overview, peopleCount } = defineProps<{
  /** The last day that counts. */
  day: number
  overview: ContributorsOverview
  peopleCount: number
}>()

const { t } = useI18n()

const totals = computed(() => {
  const sum = { comments: 0, issues: 0, pullRequests: 0, reactions: 0 }
  for (const dayTotals of overview.totals.slice(0, Math.floor(day) + 1)) {
    sum.comments += dayTotals.comments
    sum.issues += dayTotals.issues
    sum.pullRequests += dayTotals.pullRequests
    sum.reactions += dayTotals.reactions
  }

  return [
    { label: t('contributors.totals.people'), value: peopleCount },
    { label: t('contributors.totals.pull_requests'), value: sum.pullRequests },
    { label: t('contributors.totals.issues'), value: sum.issues },
    { label: t('contributors.totals.comments'), value: sum.comments },
    { label: t('contributors.totals.reactions'), value: sum.reactions },
  ]
})
</script>

<template>
  <dl class="m-0 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
    <div
      v-for="total in totals"
      :key="total.label"
      class="flex flex-col-reverse justify-end first:max-sm:col-span-2"
    >
      <dt class="text-sm text-fg-muted">{{ total.label }}</dt>
      <dd class="m-0 font-mono text-2xl text-fg tabular-nums sm:text-3xl">
        {{ $n(total.value) }}
      </dd>
    </div>
  </dl>
</template>
