<script setup lang="ts">
import type { ChristmasPresent } from '#shared/schemas/christmas'
import type { PresentSlot } from './scene'
import { PRESENT_SLOTS, SCENE_HEIGHT, SCENE_WIDTH } from './scene'

const LANDING_DELAY_MS = 13_600

const { noTooltip } = defineProps<{
  noTooltip?: boolean
}>()

const root = useTemplateRef('root')
const presents = shallowRef<ChristmasPresent[]>([])
const hoveredIndex = ref<number | null>(null)
const focusedIndex = ref<number | null>(null)
const activeIndex = computed(() => hoveredIndex.value ?? focusedIndex.value)
const landingDelay = ref(LANDING_DELAY_MS)

const linkedPresents = computed(() =>
  presents.value
    .flatMap((present, index) => {
      const slot = PRESENT_SLOTS[index]
      return slot ? [{ present, slot, index }] : []
    })
    .toSorted((a, b) => b.slot.y - a.slot.y),
)

onMounted(async () => {
  if (noTooltip || !root.value?.offsetParent) return

  const mountedAt = performance.now()
  try {
    const response = await $fetch<{ presents: ChristmasPresent[] }>('/api/christmas/presents')
    landingDelay.value = Math.max(0, LANDING_DELAY_MS - (performance.now() - mountedAt))
    presents.value = response.presents
  } catch {}
})

function getHitAreaStyle({ x, y, width, height }: PresentSlot) {
  return {
    left: toPercent(x - 3, SCENE_WIDTH),
    top: toPercent(y - height - 4, SCENE_HEIGHT),
    width: toPercent(width + 6, SCENE_WIDTH),
    height: toPercent(height + 6, SCENE_HEIGHT),
  }
}

function getTagStyle({ x, y, width, height, align = 'center' }: PresentSlot) {
  return {
    left: toPercent(align === 'end' ? x + width : x + width / 2, SCENE_WIDTH),
    bottom: toPercent(SCENE_HEIGHT - (y - height - 9), SCENE_HEIGHT),
    translate: align === 'end' ? '-100% 0' : '-50% 0',
  }
}

function describePresent({ to, from, since, isNew }: ChristmasPresent) {
  const sender = from ? from.login : 'Santa'
  const details = since ? `, sponsoring since ${since}${isNew ? ', new this Christmas' : ''}` : ''

  return `A present for ${to.login} from ${sender}${details}. Opens merrychristmas.dev`
}

function getTagLine({ since, isNew }: ChristmasPresent) {
  if (!since) return 'a sponsorship'

  return isNew ? `sponsoring since ${since}, new this christmas` : `sponsoring since ${since}`
}

function toPercent(value: number, total: number) {
  return `${(value / total) * 100}%`
}
</script>

<template>
  <NoodleChristmasArt v-if="noTooltip" class="mx-auto w-full h-auto max-w-full" />
  <TooltipApp v-else interactive :tooltip-attr="{ class: 'w-[calc(100%-2rem)]! max-w-sm!' }">
    <template #content>
      <p class="text-sm font-medium text-fg mb-1">
        <span class="text-fg-subtle">
          Thank open source makers
          <br />
          <a
            href="https://merrychristmas.dev/"
            target="_blank"
            rel="noopener noreferrer"
            class="underline"
            >merrychristmas.dev</a
          >
        </span>
      </p>
    </template>
    <div ref="root" class="relative mx-auto w-86 sm:w-150 max-w-full -mb-8">
      <NoodleChristmasArt
        class="block w-full h-auto"
        :active-present="activeIndex"
        aria-hidden="true"
      />
      <ul
        v-if="linkedPresents.length"
        class="absolute inset-0 m-0 p-0 list-none pointer-events-none"
        :style="{ '--landing-delay': `${landingDelay}ms` }"
        aria-label="Presents under the tree, from merrychristmas.dev"
      >
        <li v-for="{ present, slot, index } in linkedPresents" :key="present.id">
          <a
            :href="present.url"
            target="_blank"
            rel="noopener"
            class="absolute pointer-events-auto rounded-md outline-none focus-visible:(outline-2 outline-accent outline-offset-1)"
            :class="{ 'noodle-christmas-dropped-link': slot.isDropped }"
            :style="getHitAreaStyle(slot)"
            :aria-label="describePresent(present)"
            @mouseenter="hoveredIndex = index"
            @mouseleave="hoveredIndex = null"
            @focus="focusedIndex = index"
            @blur="focusedIndex = null"
          />
          <div
            v-if="activeIndex === index"
            aria-hidden="true"
            class="absolute z-10 w-52 pointer-events-none rounded-lg border border-border bg-bg-elevated px-3 py-2.5 text-start font-mono text-xs shadow-lg motion-safe:animate-rise-in"
            :style="getTagStyle(slot)"
          >
            <dl class="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5">
              <dt class="text-fg-subtle">to</dt>
              <dd class="m-0 flex min-w-0 items-center gap-1.5 text-fg">
                <img
                  :src="present.to.avatarUrl"
                  alt=""
                  width="20"
                  height="20"
                  class="size-5 shrink-0 rounded-full"
                  referrerpolicy="no-referrer"
                />
                <span class="truncate">{{ present.to.login }}</span>
              </dd>
              <dt class="text-fg-subtle">from</dt>
              <dd class="m-0 flex min-w-0 items-center gap-1.5 text-fg">
                <img
                  v-if="present.from"
                  :src="present.from.avatarUrl"
                  alt=""
                  width="20"
                  height="20"
                  class="size-5 shrink-0 rounded-full"
                  referrerpolicy="no-referrer"
                />
                <span
                  v-else
                  class="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#d63b35] text-[0.625rem]"
                >
                  🎅
                </span>
                <span class="truncate">{{ present.from?.login ?? 'Santa' }}</span>
              </dd>
            </dl>
            <p class="mt-2 mb-0 text-fg-muted">{{ getTagLine(present) }}</p>
            <p class="mt-1.5 mb-0 text-accent">merrychristmas.dev ↗</p>
          </div>
        </li>
      </ul>
    </div>
  </TooltipApp>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .noodle-christmas-dropped-link {
    animation: noodle-christmas-landed 0.01s var(--landing-delay) both;
  }
}

@keyframes noodle-christmas-landed {
  from {
    visibility: hidden;
  }
  to {
    visibility: visible;
  }
}
</style>
