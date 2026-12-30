<script setup lang="ts">
import type {
  ActivityEntry,
  ContributionKind,
  ContributorsOverview,
} from '#shared/types/contributors'
import { useFocusTrap } from '@vueuse/integrations/useFocusTrap'

const { kind, matches, overview, peopleCount } = defineProps<{
  /** Everyone's activity, with an entry for every day. */
  days: ActivityEntry[]
  kind: ContributionKind | null
  matches: Set<string> | null
  overview: ContributorsOverview
  /** How many people had joined by the selected day. */
  peopleCount: number
}>()

const day = defineModel<number>('day', { required: true })

/** How long the page takes to fade, and the bubbles to fly to their new place. */
const FLIGHT_MS = 700

const space = useTemplateRef('space')
const stage = useTemplateRef('stage')
const bloom = useTemplateRef('bloom')

const isFullScreen = shallowRef(false)
const isLeaving = shallowRef(false)
const isMoving = shallowRef(false)
const reservedHeight = shallowRef<number | null>(null)

const reducedMotion = usePreferredReducedMotion()
const isScrollLocked = useScrollLock(import.meta.client ? document : null)
const { activate, deactivate } = useFocusTrap(stage, {
  allowOutsideClick: true,
  escapeDeactivates: false,
  fallbackFocus: () => stage.value!,
  initialFocus: false,
  returnFocusOnDeactivate: false,
})

const contributors = computed(() => overview.contributors)

let inlineOffset = { height: 0, left: 0, top: 0, width: 0 }

async function enterFullScreen() {
  if (isFullScreen.value || isMoving.value || !space.value || !stage.value || !bloom.value) return

  isMoving.value = true
  const spaceBounds = space.value.getBoundingClientRect()
  const bounds = bloom.value.getBounds()
  inlineOffset = {
    height: bounds.height,
    left: bounds.left - spaceBounds.left,
    top: bounds.top - spaceBounds.top,
    width: bounds.width,
  }
  reservedHeight.value = stage.value.offsetHeight
  isScrollLocked.value = true

  await bloom.value.moveTo(async () => {
    isFullScreen.value = true
    await nextTick()
  })
  activate()
  await waitForFlight()

  // Nobody sees the page now, so this is where the bubbles can find their way back to.
  space.value?.scrollIntoView({ behavior: 'instant', block: 'center' })
  isMoving.value = false
}

async function leaveFullScreen() {
  if (!isFullScreen.value || isMoving.value || !space.value || !bloom.value) return

  isMoving.value = true
  isLeaving.value = true
  const { left, top } = space.value.getBoundingClientRect()
  await bloom.value.moveTo(
    () => {},
    new DOMRect(
      left + inlineOffset.left,
      top + inlineOffset.top,
      inlineOffset.width,
      inlineOffset.height,
    ),
  )
  await waitForFlight()

  deactivate()
  await bloom.value?.moveTo(async () => {
    isFullScreen.value = false
    isLeaving.value = false
    reservedHeight.value = null
    await nextTick()
  })
  isScrollLocked.value = false
  isMoving.value = false
}

function waitForFlight() {
  return new Promise<void>(resolve => {
    setTimeout(resolve, reducedMotion.value === 'reduce' ? 0 : FLIGHT_MS)
  })
}

onKeyStroke('Escape', event => {
  if (!isFullScreen.value) return
  event.preventDefault()
  leaveFullScreen()
})
</script>

<template>
  <div ref="space" :style="{ height: reservedHeight === null ? undefined : `${reservedHeight}px` }">
    <div
      ref="stage"
      :style="{ '--flight': `${FLIGHT_MS}ms` }"
      class="flex flex-col gap-6"
      :class="isFullScreen ? 'stage-full-screen fixed inset-0 z-60' : 'relative'"
      :role="isFullScreen ? 'dialog' : undefined"
      :aria-modal="isFullScreen ? 'true' : undefined"
      :aria-label="isFullScreen ? $t('contributors.bloom.title') : undefined"
      :tabindex="isFullScreen ? -1 : undefined"
    >
      <div
        v-if="isFullScreen"
        class="stage-backdrop pointer-events-none absolute inset-0 -z-1 bg-bg"
        :class="{ 'opacity-0': isLeaving }"
        aria-hidden="true"
      />

      <ContributorBloom
        ref="bloom"
        :contributors
        :day
        :kind
        :matches
        :class="isFullScreen ? 'min-h-0 flex-1' : 'h-105 sm:h-150'"
      />

      <ContributorTimeline
        v-model:day="day"
        :days
        :full-screen="isFullScreen"
        :kind
        :people-count
        :start-date="overview.startDate"
        class="stage-controls relative"
        :class="{ 'opacity-0': isLeaving }"
        @play="enterFullScreen"
        @toggle-full-screen="isFullScreen ? leaveFullScreen() : enterFullScreen()"
      />

      <ContributorTotals
        v-if="isFullScreen"
        :day
        :overview
        :people-count
        class="stage-controls relative -order-1"
        :class="{ 'opacity-0': isLeaving }"
      />
    </div>
  </div>
</template>

<style scoped>
.stage-full-screen {
  padding: max(1.5rem, env(safe-area-inset-top)) max(1.5rem, env(safe-area-inset-right))
    max(1.5rem, env(safe-area-inset-bottom)) max(1.5rem, env(safe-area-inset-left));
  outline: none;
}

@media (prefers-reduced-motion: no-preference) {
  .stage-backdrop,
  .stage-controls {
    transition: opacity var(--flight) ease;
  }

  .stage-backdrop,
  .stage-full-screen .stage-controls {
    animation: stage-fade-in var(--flight) ease;
  }
}

@keyframes stage-fade-in {
  from {
    opacity: 0;
  }
}
</style>
