<script setup lang="ts">
import type { ContributionKind, ContributorStats } from '#shared/types/contributors'
import type { BloomNode, BloomSize } from '#shared/utils/contributor-bloom'
import {
  createBloomNodes,
  findBloomNode,
  getBloomNodeAt,
  setBloomTargets,
  settleBloom,
  stepBloom,
} from '#shared/utils/contributor-bloom'
import { getPoints, getTopKind, hasJoined } from '#shared/utils/contributor-stats'

const { contributors, day, kind, matches } = defineProps<{
  contributors: ContributorStats[]
  /** The last day that counts. A fraction means that the next one is under way. */
  day: number
  kind: ContributionKind | null
  /** Logins that stand out while everyone else fades, or `null` to show everyone. */
  matches: Set<string> | null
}>()

const MIN_AVATAR_RADIUS = 8
const FADED_OPACITY = 0.12
const STEP_MS = 1000 / 60
const MAX_STEPS_PER_FRAME = 3
const MAX_PIXEL_RATIO = 2
const REPLAY_HEAT = 0.5
const QUICK_COOLING = 0.9
const FLIGHT_SLOWDOWN = 0.9
const MIN_FLIGHT = 0.5
const TOOLTIP_MARGIN = 110
const TOOLTIP_ROOM_ABOVE = 72

const box = useTemplateRef('box')
const canvas = useTemplateRef('canvas')

const isVisible = useElementVisibility(box, { once: true })
const reducedMotion = usePreferredReducedMotion()
const { pixelRatio: devicePixelRatio } = useDevicePixelRatio()
const pixelRatio = computed(() => Math.min(devicePixelRatio.value, MAX_PIXEL_RATIO))
const { colors } = useColors(box, { watchHtmlAttributes: true })
const { kindLabels } = useContributionLabels()
const { getSprite } = useContributorAvatars(() => {
  if (!isActive.value) draw()
})

const hoveredIndex = shallowRef<number | null>(null)
/** The canvas fills the whole stage, so bubbles can leave the area they rest in. */
const canvasSize = shallowRef<BloomSize>({ height: 0, width: 0 })
/** Where the bubbles rest, relative to the canvas. */
const area = shallowRef({ height: 0, left: 0, top: 0, width: 0 })
let targetBounds: DOMRect | null = null

const activePosition = shallowRef({ radius: 0, x: 0, y: 0 })

let nodes: BloomNode[] = []
let nodeKinds: ContributionKind[] = []
let heat = 0
let pendingTime = 0
/** How far the bubbles still are from their place while they fly there together. */
let flight = { x: 0, y: 0 }
let previousFlight = flight

const { isActive, pause, resume } = useRafFn(
  ({ delta }) => {
    // Slow frames catch up a little, but a long pause doesn't make the bubbles jump.
    pendingTime = Math.min(pendingTime + (delta || STEP_MS), MAX_STEPS_PER_FRAME * STEP_MS)
    while (pendingTime >= STEP_MS && (heat > 0 || isFlying())) {
      if (heat > 0) heat = stepBloom(nodes, getSize(), heat)
      stepFlight()
      pendingTime -= STEP_MS
    }
    draw()
    if (heat === 0 && !isFlying()) pause()
  },
  { immediate: false },
)

const finalPoints = computed(() =>
  contributors.map(contributor => getPoints(contributor.days, kind)),
)

const activeIndex = computed(() => {
  if (hoveredIndex.value !== null) return hoveredIndex.value
  if (matches?.size !== 1) return null
  const index = contributors.findIndex(({ login }) => matches.has(login))
  return index === -1 ? null : index
})

const activeContributor = computed(() => {
  const contributor = activeIndex.value === null ? null : contributors[activeIndex.value]
  if (!contributor) return null

  const points = getPointsSoFar(contributor)
  if (points === 0) return null

  return { ...contributor, points, topKind: kind ?? getTopKind(contributor.days, day) }
})

const linkStyle = computed(() => {
  const { radius, x, y } = activePosition.value
  return {
    height: `${radius * 2}px`,
    left: `${x - radius}px`,
    top: `${y - radius}px`,
    width: `${radius * 2}px`,
  }
})

const tooltipStyle = computed(() => {
  const { radius, x, y } = activePosition.value
  const left = Math.min(
    Math.max(x, TOOLTIP_MARGIN),
    Math.max(canvasSize.value.width - TOOLTIP_MARGIN, 0),
  )
  const isAbove = y - radius > TOOLTIP_ROOM_ABOVE
  const top = isAbove ? y - radius - 8 : y + radius + 8
  return {
    left: `${left}px`,
    top: `${top}px`,
    transform: `translate(-50%, ${isAbove ? '-100%' : '0'})`,
  }
})

watch(
  [() => contributors, () => kind, area, isVisible, () => reducedMotion.value === 'reduce'],
  () => updateTargets(),
)
watch(
  () => day,
  () => updateTargets(REPLAY_HEAT),
)
watch([colors, () => matches, activeIndex, pixelRatio], () => {
  if (!isActive.value) draw()
})

useResizeObserver(box, measure)
onMounted(measure)

/** Measures only when nothing is on its way, so a flight isn't cut short. */
function measure() {
  if (!canvas.value || !box.value) return

  const canvasBounds = canvas.value.getBoundingClientRect()
  const { height, left, top, width } = targetBounds ?? box.value.getBoundingClientRect()
  canvasSize.value = { height: canvasBounds.height, width: canvasBounds.width }
  area.value = { height, left: left - canvasBounds.left, top: top - canvasBounds.top, width }
}

function getBounds(): DOMRect {
  return targetBounds ?? box.value!.getBoundingClientRect()
}

/**
 * Lets the bubbles fly to a new place on the screen. They stay where they are while `change`
 * updates the page, then head for the new area, which is `bounds` or else the box itself.
 */
async function moveTo(change: () => Promise<void> | void, bounds: DOMRect | null = null) {
  const before = getBounds()
  await change()
  if (!box.value) return

  targetBounds = bounds
  const after = getBounds()
  const x = before.left + before.width / 2 - after.left - after.width / 2
  const y = before.top + before.height / 2 - after.top - after.height / 2
  flight = { x: flight.x + x, y: flight.y + y }
  previousFlight = { x: previousFlight.x + x, y: previousFlight.y + y }

  measure()
  updateTargets()
  draw()
}

defineExpose({ getBounds, moveTo })

function isFlying(): boolean {
  return flight.x !== 0 || flight.y !== 0
}

function stepFlight() {
  previousFlight = flight
  flight =
    Math.hypot(flight.x, flight.y) < MIN_FLIGHT
      ? { x: 0, y: 0 }
      : { x: flight.x * FLIGHT_SLOWDOWN, y: flight.y * FLIGHT_SLOWDOWN }
}

function getFlightOffset() {
  if (!isActive.value || !isFlying()) return flight

  const progress = pendingTime / STEP_MS
  return {
    x: previousFlight.x + (flight.x - previousFlight.x) * progress,
    y: previousFlight.y + (flight.y - previousFlight.y) * progress,
  }
}

function getSize(): BloomSize {
  return { height: area.value.height, width: area.value.width }
}

function getPointsSoFar(contributor: ContributorStats): number {
  return hasJoined(contributor, day) ? getPoints(contributor.days, kind, day) : 0
}

function updateTargets(startHeat = 1) {
  if (!isVisible.value || area.value.width === 0 || area.value.height === 0) return

  const size = getSize()
  if (nodes.length !== contributors.length) nodes = createBloomNodes(contributors.length, size)

  const points = contributors.map(getPointsSoFar)
  nodeKinds = contributors.map(contributor => kind ?? getTopKind(contributor.days, day))
  setBloomTargets(nodes, points, size, finalPoints.value)

  if (reducedMotion.value === 'reduce') {
    pause()
    settleBloom(nodes, size, QUICK_COOLING)
    flight = { x: 0, y: 0 }
    previousFlight = flight
    draw()
    return
  }

  heat = Math.max(heat, startHeat)
  resume()
}

function draw() {
  const context = canvas.value?.getContext('2d')
  const { height, width } = canvasSize.value
  if (!canvas.value || !context || width === 0) return

  const canvasWidth = Math.round(width * pixelRatio.value)
  const canvasHeight = Math.round(height * pixelRatio.value)
  if (canvas.value.width !== canvasWidth || canvas.value.height !== canvasHeight) {
    canvas.value.width = canvasWidth
    canvas.value.height = canvasHeight
  }

  context.setTransform(pixelRatio.value, 0, 0, pixelRatio.value, 0, 0)
  context.clearRect(0, 0, width, height)
  const center = getCenter()
  context.translate(center.x, center.y)

  const progress = getStepProgress()
  for (const [index, node] of nodes.entries()) {
    const contributor = contributors[index]
    const position = getBloomNodeAt(node, progress)
    if (!contributor || position.radius < 0.3) continue

    context.globalAlpha = !matches || matches.has(contributor.login) ? 1 : FADED_OPACITY
    drawNode(context, position, node.targetRadius, contributor, nodeKinds[index] ?? 'community')
  }
  context.globalAlpha = 1

  drawActiveNode(context)
}

function getCenter() {
  const { height, left, top, width } = area.value
  const offset = getFlightOffset()
  return { x: left + width / 2 + offset.x, y: top + height / 2 + offset.y }
}

/** How far the frame is into the next step, so motion stays smooth on any refresh rate. */
function getStepProgress(): number {
  return isActive.value && heat > 0 ? pendingTime / STEP_MS : 1
}

function drawNode(
  context: CanvasRenderingContext2D,
  { radius, x, y }: BloomNode['previous'],
  targetRadius: number,
  contributor: ContributorStats,
  nodeKind: ContributionKind,
) {
  context.fillStyle = getKindColor(nodeKind)
  context.beginPath()
  context.arc(x, y, radius, 0, Math.PI * 2)
  context.fill()

  if (targetRadius < MIN_AVATAR_RADIUS) return
  const sprite = getSprite(contributor.id, targetRadius * 2 * pixelRatio.value)
  if (!sprite) return

  const ringWidth = radius > 24 ? 3 : 2
  const spriteRadius = Math.max(radius - ringWidth, 0)
  context.drawImage(sprite, x - spriteRadius, y - spriteRadius, spriteRadius * 2, spriteRadius * 2)
}

function drawActiveNode(context: CanvasRenderingContext2D) {
  const node = activeIndex.value === null ? undefined : nodes[activeIndex.value]
  if (!node || node.radius < 0.3) return

  const { radius, x, y } = getBloomNodeAt(node, getStepProgress())

  const center = getCenter()
  context.strokeStyle = colors.value.fg ?? 'currentColor'
  context.lineWidth = 2
  context.beginPath()
  context.arc(x, y, radius + 3, 0, Math.PI * 2)
  context.stroke()

  activePosition.value = {
    radius: Math.max(radius, MIN_AVATAR_RADIUS),
    x: x + center.x,
    y: y + center.y,
  }
}

function getKindColor(nodeKind: ContributionKind): string {
  const kindColors: Record<ContributionKind, string | undefined> = {
    community: colors.value.contributionCommunity,
    features: colors.value.contributionFeatures,
    fixes: colors.value.contributionFixes,
    upkeep: colors.value.contributionUpkeep,
  }
  return kindColors[nodeKind] || 'gray'
}

function updateHoveredNode(event: PointerEvent) {
  const bounds = box.value?.getBoundingClientRect()
  if (!bounds) return

  const offset = getFlightOffset()
  hoveredIndex.value = findBloomNode(
    nodes,
    event.clientX - bounds.left - bounds.width / 2 - offset.x,
    event.clientY - bounds.top - bounds.height / 2 - offset.y,
  )
}

onKeyStroke('Escape', () => {
  hoveredIndex.value = null
})

function clearHoveredNode(event: PointerEvent) {
  if (event.pointerType === 'mouse') hoveredIndex.value = null
}
</script>

<template>
  <div
    ref="box"
    @pointermove="updateHoveredNode"
    @pointerdown="updateHoveredNode"
    @pointerleave="clearHoveredNode"
  >
    <canvas
      ref="canvas"
      class="pointer-events-none absolute inset-0 size-full"
      role="img"
      :aria-label="$t('contributors.bloom.label')"
    />

    <template v-if="activeContributor">
      <!-- The leaderboard links to the same profiles for keyboards and screen readers. -->
      <NuxtLink
        :to="{
          name: 'contributors-username',
          params: { username: activeContributor.login },
        }"
        class="absolute rounded-full"
        :style="linkStyle"
        tabindex="-1"
        aria-hidden="true"
      />
      <div
        class="absolute z-10 w-max max-w-55 pointer-events-none rounded-lg border border-border bg-bg px-3 py-2 text-sm"
        :style="tooltipStyle"
        aria-hidden="true"
      >
        <p class="truncate font-mono text-fg">{{ activeContributor.login }}</p>
        <p class="flex items-center gap-1.5 whitespace-nowrap text-xs text-fg-muted">
          <span
            class="size-2 shrink-0 rounded-full"
            :class="KIND_BACKGROUND_CLASSES[activeContributor.topKind]"
          />
          {{ kindLabels[activeContributor.topKind] }},
          {{
            $t(
              'contributors.points',
              { count: $n(activeContributor.points) },
              activeContributor.points,
            )
          }}
        </p>
      </div>
    </template>
  </div>
</template>
