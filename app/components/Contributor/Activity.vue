<script setup lang="ts">
import type { ActivityEntry } from '#shared/types/contributors'
import { CONTRIBUTION_KINDS, getBusiestWeek, getPoints } from '#shared/utils/contributor-stats'

const { startDate, weekCount, weeks } = defineProps<{
  startDate: string
  weekCount: number
  weeks: ActivityEntry[]
}>()

const { n, t } = useI18n()
const formatDay = useDayFormatter(() => startDate)
const formatWeek = (week: number) => formatDay(week * 7)
const { kindLabels } = useContributionLabels()
const chart = useTemplateRef('chart')
const slider = useTemplateRef('slider')
const selectedWeek = shallowRef<number | null>(null)

const kinds = computed(() => CONTRIBUTION_KINDS.filter(kind => getPoints(weeks, kind) > 0))
const busiestWeek = computed(() => getBusiestWeek(weeks))
const selectedPoints = computed(() =>
  getPoints(weeks.filter(([week]) => week === selectedWeek.value)),
)

const weekText = computed(() => {
  if (selectedWeek.value !== null) {
    return t(
      'contributors.profile.week_points',
      { date: formatWeek(selectedWeek.value), count: n(selectedPoints.value) },
      selectedPoints.value,
    )
  }
  if (!busiestWeek.value) return ''

  const points = getPoints([busiestWeek.value])
  return t(
    'contributors.profile.busiest_week',
    { date: formatWeek(busiestWeek.value[0]), count: n(points) },
    points,
  )
})

function selectWeek(event: Event) {
  selectedWeek.value = (event.target as HTMLInputElement).valueAsNumber
}

function selectHoveredWeek(event: PointerEvent) {
  const bounds = chart.value?.getBoundingClientRect()
  if (!bounds || bounds.width === 0) return

  const week = Math.floor(((event.clientX - bounds.left) / bounds.width) * weekCount)
  selectedWeek.value = Math.min(Math.max(week, 0), weekCount - 1)
}

function clearHoveredWeek() {
  if (document.activeElement !== slider.value) selectedWeek.value = null
}
</script>

<template>
  <div>
    <div
      ref="chart"
      dir="ltr"
      class="relative h-32 rounded-sm border-b border-border has-[:focus-visible]:(outline-2 outline-offset-2 outline-accent) sm:h-40"
      @pointermove="selectHoveredWeek"
      @pointerleave="clearHoveredWeek"
    >
      <span
        v-if="selectedWeek !== null"
        class="absolute inset-y-0 bg-fg/10"
        :style="{ left: `${(selectedWeek / weekCount) * 100}%`, width: `${100 / weekCount}%` }"
      />
      <ContributorActivityChart :weeks :week-count class="relative size-full" />
      <input
        ref="slider"
        type="range"
        min="0"
        :max="weekCount - 1"
        step="1"
        :value="selectedWeek ?? busiestWeek?.[0] ?? 0"
        class="absolute inset-0 m-0 size-full cursor-default appearance-none rounded-sm opacity-0"
        :aria-label="$t('contributors.profile.week')"
        :aria-valuetext="weekText"
        @input="selectWeek"
        @focus="selectedWeek ??= busiestWeek?.[0] ?? 0"
        @blur="selectedWeek = null"
      />
    </div>
    <div class="mt-3 flex flex-col gap-2 text-sm text-fg-muted sm:flex-row sm:justify-between">
      <p class="tabular-nums" aria-hidden="true">{{ weekText }}</p>
      <ul class="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
        <li v-for="kind in kinds" :key="kind" class="flex items-center gap-1.5">
          <span
            class="size-2 rounded-full"
            :class="KIND_BACKGROUND_CLASSES[kind]"
            aria-hidden="true"
          />
          {{ kindLabels[kind] }}
        </li>
      </ul>
    </div>
  </div>
</template>
