<script setup lang="ts">
import type { ActivityEntry, ContributionKind } from '#shared/types/contributors'
import { getDayDate, getWeek, groupByWeek } from '#shared/utils/contributor-stats'

const {
  days,
  fullScreen = false,
  kind,
  peopleCount,
  startDate,
} = defineProps<{
  /** Everyone's activity, with an entry for every day. */
  days: ActivityEntry[]
  fullScreen?: boolean
  kind: ContributionKind | null
  /** How many people had joined by the selected day. */
  peopleCount: number
  startDate: string
}>()

const emit = defineEmits<{
  play: []
  toggleFullScreen: []
}>()

const day = defineModel<number>('day', { required: true })

const REPLAY_MS = 15_000
const REDUCED_MOTION_DAYS = 14

const { locale } = useI18n()
const formatDay = useDayFormatter(() => startDate)
const reducedMotion = usePreferredReducedMotion()

const weeks = computed(() => groupByWeek(days))
const lastDay = computed(() => days.length - 1)
const replayTimes = computed(() => getReplayTimes(days, kind, REPLAY_MS))

const months = computed(() => {
  const formatter = new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' })
  let previousMonth = -1

  return weeks.value.flatMap(([week]) => {
    const date = getDayDate(startDate, week * 7)
    const month = date.getUTCMonth()
    if (month === previousMonth) return []

    previousMonth = month
    return [{ label: formatter.format(date), start: (week / weeks.value.length) * 100, week }]
  })
})

let elapsed = 0
let firstDay = 0

const {
  isActive: isPlaying,
  pause,
  resume,
} = useRafFn(
  ({ delta }) => {
    elapsed += delta
    const position = getReplayPosition(replayTimes.value, elapsed)
    day.value =
      reducedMotion.value === 'reduce' && position < lastDay.value
        ? Math.max(Math.floor(position / REDUCED_MOTION_DAYS) * REDUCED_MOTION_DAYS, firstDay)
        : position
    if (position >= lastDay.value) pause()
  },
  { immediate: false },
)

function selectDay(event: Event) {
  pause()
  day.value = (event.target as HTMLInputElement).valueAsNumber
}

function togglePlayback() {
  if (isPlaying.value) {
    pause()
    return
  }

  emit('play')
  const isRestart = day.value >= lastDay.value
  firstDay = isRestart ? 0 : day.value
  elapsed = isRestart ? 0 : getReplayElapsed(replayTimes.value, day.value)
  resume()
}

watch(
  () => kind,
  () => {
    elapsed = getReplayElapsed(replayTimes.value, day.value)
  },
)
</script>

<template>
  <div>
    <div class="mb-3 flex items-center gap-3">
      <ButtonBase
        :classicon="isPlaying ? 'i-lucide:pause' : 'i-lucide:play'"
        @click="togglePlayback"
      >
        {{ isPlaying ? $t('contributors.timeline.pause') : $t('contributors.timeline.play') }}
      </ButtonBase>
      <p
        class="tabular-nums"
        :class="fullScreen ? 'font-mono text-lg text-fg sm:text-2xl' : 'text-sm text-fg-muted'"
      >
        {{
          day >= lastDay
            ? $t('contributors.timeline.now')
            : $t('contributors.timeline.until', { date: formatDay(day) })
        }}
      </p>
      <ButtonBase
        class="ms-auto"
        :classicon="fullScreen ? 'i-lucide:minimize' : 'i-lucide:maximize'"
        :aria-label="
          fullScreen
            ? $t('contributors.timeline.leave_full_screen')
            : $t('contributors.timeline.enter_full_screen')
        "
        @click="emit('toggleFullScreen')"
      />
    </div>

    <div dir="ltr">
      <div class="relative h-16 border-b border-border">
        <ContributorActivityChart
          :weeks
          :kind
          :week-count="weeks.length"
          :until-week="getWeek(day)"
          class="size-full"
        />
        <!-- The last week may not be over, so the slider ends where the days do. -->
        <input
          :value="Math.floor(day)"
          type="range"
          min="0"
          :max="lastDay"
          step="1"
          class="timeline-input absolute inset-y-0 inset-is-0 m-0 h-full cursor-ew-resize rounded-sm"
          :style="{ width: `${(days.length / (weeks.length * 7)) * 100}%` }"
          :aria-label="$t('contributors.timeline.label')"
          :aria-valuetext="
            $t(
              'contributors.timeline.value',
              { date: formatDay(day), count: $n(peopleCount) },
              peopleCount,
            )
          "
          @input="selectDay"
        />
      </div>
      <div class="relative h-5 text-2xs text-fg-subtle" aria-hidden="true">
        <span
          v-for="(month, index) in months"
          :key="month.week"
          class="absolute top-1.5"
          :class="{ 'max-sm:hidden': index % 2 === 1 }"
          :style="{ left: `${month.start}%` }"
        >
          {{ month.label }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.timeline-input {
  appearance: none;
  background: transparent;
}

.timeline-input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.timeline-input::-webkit-slider-runnable-track {
  height: 100%;
}

.timeline-input::-moz-range-track {
  height: 100%;
}

.timeline-input::-webkit-slider-thumb {
  appearance: none;
  width: 4px;
  height: 100%;
  border: 0;
  border-radius: 2px;
  background: var(--fg);
}

.timeline-input::-moz-range-thumb {
  width: 4px;
  height: 100%;
  border: 0;
  border-radius: 2px;
  background: var(--fg);
}

@media (forced-colors: active) {
  .timeline-input::-webkit-slider-thumb {
    forced-color-adjust: none;
    background: CanvasText;
  }

  .timeline-input::-moz-range-thumb {
    forced-color-adjust: none;
    background: CanvasText;
  }
}
</style>
