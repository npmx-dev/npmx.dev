<script setup lang="ts">
import type { RepoRef } from '#shared/utils/git-providers'
import type { WeeklyDataPoint } from '~/types/chart'
import { onKeyDown } from '@vueuse/core'
import {
  VueUiSparkline,
  type VueUiSparklineConfig,
  type VueUiSparklineDatasetItem,
} from 'vue-data-ui/vue-ui-sparkline'
import { useColors } from '~/composables/useColors'
import { applyDataCorrection } from '~/utils/chart-data-correction'
import { OKLCH_NEUTRAL_FALLBACK, lightenOklch } from '~/utils/colors'
import { applyBlocklistCorrection } from '~/utils/download-anomalies'

import('vue-data-ui/style.css')

const props = defineProps<{
  packageName: string
  createdIso: string | null
  repoRef?: RepoRef | null | undefined
  version?: string | null
}>()

const { settings } = useSettings()

const { fetchPackageDownloadEvolution } = useCharts()
const compactNumberFormatter = useCompactNumberFormatter()

const { accentColors, selectedAccentColor } = useAccentColor()

const colorMode = useColorMode()

const resolvedMode = shallowRef<'light' | 'dark'>('light')

const rootEl = shallowRef<HTMLElement | null>(null)

onMounted(() => {
  rootEl.value = document.documentElement
  resolvedMode.value = colorMode.value === 'dark' ? 'dark' : 'light'
})

watch(
  () => colorMode.value,
  value => {
    resolvedMode.value = value === 'dark' ? 'dark' : 'light'
  },
  { flush: 'sync' },
)

const { colors } = useColors(rootEl)

const isDarkMode = computed(() => resolvedMode.value === 'dark')

const accentColorValueById = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {}
  for (const item of accentColors.value) {
    map[item.id] = item.value
  }
  return map
})

const accent = computed(() => {
  const id = selectedAccentColor.value
  return id
    ? (accentColorValueById.value[id] ?? colors.value.fgSubtle ?? OKLCH_NEUTRAL_FALLBACK)
    : (colors.value.fgSubtle ?? OKLCH_NEUTRAL_FALLBACK)
})

const pulseColor = computed(() => {
  if (!selectedAccentColor.value) {
    return colors.value.fgSubtle
  }
  return isDarkMode.value ? accent.value : lightenOklch(accent.value, 0.5)
})

const weeklyDownloads = shallowRef<WeeklyDataPoint[]>([])
const isLoadingWeeklyDownloads = shallowRef(true)
const hasWeeklyDownloads = computed(() => weeklyDownloads.value.length > 0)

async function loadWeeklyDownloads() {
  if (!import.meta.client) return

  isLoadingWeeklyDownloads.value = true
  try {
    const result = await fetchPackageDownloadEvolution(
      () => props.packageName,
      () => props.createdIso,
      () => ({ granularity: 'week' as const, weeks: 52 }),
    )
    weeklyDownloads.value = (result as WeeklyDataPoint[]) ?? []
  } catch {
    weeklyDownloads.value = []
  } finally {
    isLoadingWeeklyDownloads.value = false
  }
}

onMounted(async () => {
  await loadWeeklyDownloads()
})

watch(
  () => props.packageName,
  () => loadWeeklyDownloads(),
)

const correctedDownloads = computed<WeeklyDataPoint[]>(() => {
  let data = weeklyDownloads.value as WeeklyDataPoint[]
  if (!data.length) return data
  if (settings.value.chartFilter.anomaliesFixed) {
    data = applyBlocklistCorrection({
      data,
      packageName: props.packageName,
      granularity: 'weekly',
    }) as WeeklyDataPoint[]
  }
  data = applyDataCorrection(data, settings.value.chartFilter) as WeeklyDataPoint[]
  return data
})

const dataset = computed<VueUiSparklineDatasetItem[]>(() =>
  correctedDownloads.value.map(d => ({
    value: d?.value ?? 0,
    period: $t('package.trends.date_range', {
      start: d.weekStart ?? '-',
      end: d.weekEnd ?? '-',
    }),
  })),
)

const trendsRoute = computed(() => {
  if (!props.version) return null
  return packageStatsRoute(props.packageName, props.version, '#trends')
})

const lastDatapoint = computed(() => dataset.value.at(-1)?.period ?? '')

const showPulse = shallowRef(true)
const keyboardShortcuts = useKeyboardShortcuts()

const cheatCode = [
  'arrowup',
  'arrowright',
  'arrowleft',
  'arrowup',
  'arrowleft',
  'arrowright',
] as const

type CheatKey = (typeof cheatCode)[number]

const easterEgg = shallowRef<CheatKey[]>([])
let resetTimeout: ReturnType<typeof setTimeout> | undefined
const easterEggResetDelay = 1500

function resetEasterEgg() {
  easterEgg.value = []
  clearTimeout(resetTimeout)
  resetTimeout = undefined
}

function pushEasterEggKey(key: CheatKey) {
  clearTimeout(resetTimeout)
  resetTimeout = setTimeout(resetEasterEgg, easterEggResetDelay)

  const nextIndex = easterEgg.value.length
  const expectedKey = cheatCode[nextIndex]
  // Reset if the position is wrong
  if (!expectedKey || expectedKey !== key) {
    resetEasterEgg()
    return
  }

  easterEgg.value.push(key)

  // Match! reset & trigger
  if (easterEgg.value.length === cheatCode.length) {
    resetEasterEgg()
    layEgg()
  }
}

onKeyDown(
  'ArrowUp',
  e => {
    if (!keyboardShortcuts.value) return
    pushEasterEggKey('arrowup')
  },
  { dedupe: true },
)

onKeyDown(
  'ArrowRight',
  e => {
    if (!keyboardShortcuts.value) return
    pushEasterEggKey('arrowright')
  },
  { dedupe: true },
)

onKeyDown(
  'ArrowLeft',
  e => {
    if (!keyboardShortcuts.value) return
    pushEasterEggKey('arrowleft')
  },
  { dedupe: true },
)

onBeforeUnmount(() => {
  resetEasterEgg()
  clearTimeout(eggPulseTimeout)
  eggPulseTimeout = undefined
})

const eggPulse = ref(false)

let eggPulseTimeout: ReturnType<typeof setTimeout> | undefined

function playEggPulse() {
  eggPulse.value = false
  void document.documentElement.offsetHeight
  eggPulse.value = true

  clearTimeout(eggPulseTimeout)

  eggPulseTimeout = setTimeout(() => {
    eggPulse.value = false
  }, 900)
}

function layEgg() {
  showPulse.value = false
  nextTick(() => {
    showPulse.value = true
    settings.value.enableGraphPulseLooping = !settings.value.enableGraphPulseLooping
    playEggPulse()
  })
}

const config = computed<VueUiSparklineConfig>(() => {
  return {
    a11y: {
      translations: {
        keyboardNavigation: $t(
          'package.trends.chart_assistive_text.keyboard_navigation_horizontal',
        ),
        tableAvailable: $t('package.trends.chart_assistive_text.table_available'),
        tableCaption: $t('package.trends.chart_assistive_text.table_caption'),
      },
    },
    theme: 'dark',
    /**
     * The built-in skeleton loader kicks in when the component is mounted but the data is not yet ready.
     * The configuration of the skeleton is customized for a seemless transition with the final state
     */
    skeletonConfig: {
      style: {
        backgroundColor: 'transparent',
        dataLabel: {
          show: true,
          color: 'transparent',
        },
        area: {
          color: colors.value.borderHover,
          useGradient: false,
          opacity: 10,
        },
        line: {
          color: colors.value.borderHover,
        },
      },
    },
    // Same idea: initialize the line at zero, so it nicely transitions to the final dataset
    skeletonDataset: Array.from({ length: 52 }, () => 0),
    style: {
      backgroundColor: 'transparent',
      animation: { show: false },
      area: {
        color: colors.value.borderHover,
        useGradient: false,
        opacity: 10,
      },
      dataLabel: {
        offsetX: -12,
        fontSize: 30,
        bold: false,
        color: colors.value.fg,
        formatter: ({ value }) => {
          return compactNumberFormatter.value.format(value)
        },
      },
      line: {
        color: colors.value.borderHover,
        pulse: {
          show: showPulse.value, // the pulse will not show if prefers-reduced-motion (enforced by vue-data-ui)
          loop: settings.value.enableGraphPulseLooping,
          radius: 1.5,
          color: pulseColor.value!,
          easing: 'ease-in-out',
          trail: {
            show: true,
            length: 30,
            opacity: 0.75,
          },
        },
      },
      plot: {
        radius: 6,
        stroke: isDarkMode.value ? 'oklch(0.985 0 0)' : 'oklch(0.145 0 0)',
      },
      title: {
        text: String(lastDatapoint.value),
        fontSize: 12,
        color: colors.value.fgSubtle,
        bold: false,
      },
      verticalIndicator: {
        strokeDasharray: 0,
        color: isDarkMode.value ? 'oklch(0.985 0 0)' : colors.value.fgSubtle,
      },
      padding: {
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
      },
      // Drag to zoom
      zoom: {
        show: true,
        resetButton: {
          title: $t('package.trends.sparkline_zoom_reset.title'),
          ariaLabel: $t('package.trends.sparkline_zoom_reset.aria_label'),
        },
      },
    },
  }
})
</script>

<template>
  <div class="space-y-8">
    <CollapsibleSection
      id="downloads"
      :title="$t('package.downloads.title')"
      :subtitle="$t('package.downloads.subtitle')"
    >
      <template #actions>
        <LinkBase
          v-if="hasWeeklyDownloads && trendsRoute"
          variant="button-secondary"
          :to="trendsRoute"
          class="text-fg-subtle hover:text-fg transition-colors duration-200 inline-flex items-center justify-center min-w-6 min-h-6 -m-1 p-1 focus-visible:outline-accent/70 rounded"
          :aria-label="$t('package.trends.title')"
          :title="$t('package.trends.title')"
          classicon="i-lucide:chart-line"
        />
        <span v-else-if="isLoadingWeeklyDownloads" class="block size-8 -m-1" />
      </template>

      <div class="w-full h-[76px] egg-pulse-target" :class="{ 'egg-pulse': eggPulse }">
        <template v-if="isLoadingWeeklyDownloads || hasWeeklyDownloads">
          <ClientOnly>
            <VueUiSparkline class="w-full max-w-xs" :dataset :config>
              <!-- Keyboard navigation hint -->
              <template #hint="{ isVisible }">
                <p v-if="isVisible" class="text-accent text-xs text-center mt-2" aria-hidden="true">
                  {{ $t('package.downloads.sparkline_nav_hint') }}
                </p>
              </template>

              <template #skeleton>
                <!-- This empty div overrides the default built-in scanning animation on load -->
                <div></div>
              </template>
            </VueUiSparkline>
            <template #fallback>
              <!-- Skeleton matching VueUiSparkline layout (title 24px + SVG aspect 500:80) -->
              <div class="max-w-xs">
                <!-- Title row: fontSize * 2 = 24px -->
                <div class="h-6 flex items-center ps-3">
                  <SkeletonInline class="h-3 w-36" />
                </div>
                <!-- Chart area: matches SVG viewBox 500:80 -->
                <div class="aspect-[500/80] flex items-center">
                  <!-- Data label (covers ~42% width, matching dataLabel.offsetX) -->
                  <div class="w-[42%] flex items-center ps-0.5">
                    <SkeletonInline class="h-7 w-24" />
                  </div>
                  <!-- Sparkline line placeholder -->
                  <div class="flex-1 flex items-end pe-3">
                    <SkeletonInline class="h-px w-full" />
                  </div>
                </div>
              </div>
            </template>
          </ClientOnly>
        </template>
        <p v-else class="py-2 text-sm font-mono text-fg-subtle">
          {{ $t('package.trends.no_data') }}
        </p>
      </div>
    </CollapsibleSection>
  </div>
</template>

<style scoped>
:deep(.vue-data-ui-component svg:focus-visible) {
  outline: 0.1rem solid var(--accent) !important;
  border-radius: 0.1rem;
  outline-offset: 3px;
}
</style>

<style>
/** Overrides */
.vue-ui-sparkline-title span {
  padding: 0 !important;
  letter-spacing: 0.04rem;
  @apply font-mono;
}

.vue-ui-sparkline text {
  font-family:
    Geist Mono,
    monospace !important;
}

.egg-pulse-target {
  transform-origin: center;
  will-change: transform;
}

.egg-pulse {
  animation: egg-heartbeat 900ms ease-in-out 0ms 1;
}

/* 3 heart pulses */
@keyframes egg-heartbeat {
  0% {
    transform: scale(1);
  }
  10% {
    transform: scale(1.1);
  }
  20% {
    transform: scale(1);
  }
  35% {
    transform: scale(1.03);
  }
  45% {
    transform: scale(1);
  }
  60% {
    transform: scale(1.01);
  }
  70% {
    transform: scale(1);
  }
  100% {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .egg-pulse {
    animation: none !important;
    transform: none !important;
  }
}
</style>
