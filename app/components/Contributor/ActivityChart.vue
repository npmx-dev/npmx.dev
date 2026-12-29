<script setup lang="ts">
import type { ContributionKind, ActivityEntry } from '#shared/types/contributors'
import type { ActivityBar } from '#shared/utils/contributor-chart'
import { getActivityBars } from '#shared/utils/contributor-chart'
import { CONTRIBUTION_KINDS } from '#shared/utils/contributor-stats'

const {
  kind = null,
  untilWeek = Infinity,
  weekCount,
  weeks,
} = defineProps<{
  kind?: ContributionKind | null
  /** Later weeks are faded out. */
  untilWeek?: number
  weekCount: number
  weeks: ActivityEntry[]
}>()

const WIDTH = 1000
const HEIGHT = 100

const bars = computed(() =>
  getActivityBars(weeks, { height: HEIGHT, kind, minHeight: 4, weekCount, width: WIDTH }),
)

const layers = computed(() => [
  { id: 'past', opacity: 1, paths: getPaths(bars.value.filter(bar => bar.week <= untilWeek)) },
  { id: 'future', opacity: 0.2, paths: getPaths(bars.value.filter(bar => bar.week > untilWeek)) },
])

/** One path per kind, which keeps the markup small when many charts are on a page. */
function getPaths(layerBars: ActivityBar[]) {
  return CONTRIBUTION_KINDS.flatMap(pathKind => {
    const path = layerBars
      .flatMap(({ segments, width, x }) =>
        segments
          .filter(segment => segment.kind === pathKind)
          .map(
            ({ height, y }) =>
              `M${round(x)} ${round(y)}h${round(width)}v${round(height)}h${round(-width)}z`,
          ),
      )
      .join('')

    return path ? [{ kind: pathKind, path }] : []
  })
}

function round(value: number) {
  return Math.round(value * 10) / 10
}
</script>

<template>
  <svg
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    preserveAspectRatio="none"
    class="block"
    aria-hidden="true"
  >
    <g v-for="layer in layers" :key="layer.id" :opacity="layer.opacity">
      <path
        v-for="{ kind: pathKind, path } in layer.paths"
        :key="pathKind"
        :d="path"
        :class="KIND_FILL_CLASSES[pathKind]"
      />
    </g>
  </svg>
</template>
