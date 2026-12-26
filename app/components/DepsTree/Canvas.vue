<script setup lang="ts">
import type { DependencyTreeNode } from '~/utils/dependency-tree'
import { autoUpdate, flip, limitShift, offset, shift, useFloating } from '@floating-ui/vue'
import { pickVulnerableBranches } from '~/utils/dependency-tree'
import {
  TREE_COLORS,
  drawDependencyTree,
  findNodeAt,
  fitTree,
  getLabel,
  toScreen,
} from '~/utils/dependency-tree-canvas'

const props = defineProps<{
  /** Positioned nodes from `buildDependencyTree`, starting with the root */
  nodes: DependencyTreeNode[]
}>()

const CARD_OFFSET = 32
const ZOOM_STEP = 1.5
/** Space kept around a package when the keyboard moves it into view */
const REVEAL_MARGIN = 48

const containerRef = useTemplateRef<HTMLElement>('containerRef')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvasRef')
const cardRef = useTemplateRef<HTMLElement>('cardRef')
const hintId = useId()

const { width, height } = useElementSize(containerRef)
const {
  isSupported: canFullscreen,
  isFullscreen,
  toggle: toggleFullscreen,
} = useFullscreen(containerRef)
const { pixelRatio } = useDevicePixelRatio()
const { colors } = useResolvedColors(containerRef, TREE_COLORS, { watchHtmlAttributes: true })

const vulnerableOnly = shallowRef(false)
const hasVulnerabilities = computed(() => props.nodes[0]?.hasVulnerablePath ?? false)
const visibleNodes = computed(() =>
  vulnerableOnly.value && hasVulnerabilities.value
    ? pickVulnerableBranches(props.nodes[0]!)
    : props.nodes,
)

const selectedId = shallowRef<string | null>(null)
const hoveredId = shallowRef<string | null>(null)
const selectedNode = computed(
  () => visibleNodes.value.find(node => node.parent && node.id === selectedId.value) ?? null,
)

const { viewport, hasMoved, isDragging, toCanvasPoint, panBy, zoomAt } = useCanvasViewport(
  canvasRef,
  {
    onTap: point => {
      selectedId.value = findNodeAt(visibleNodes.value, point, viewport.value)?.id ?? null
    },
  },
)

function fit() {
  viewport.value = fitTree(visibleNodes.value, { width: width.value, height: height.value })
  hasMoved.value = false
}

function zoomBy(factor: number) {
  zoomAt({ x: width.value / 2, y: height.value / 2 }, factor)
}

function onPointerMove(event: PointerEvent) {
  hoveredId.value = isDragging.value
    ? null
    : (findNodeAt(visibleNodes.value, toCanvasPoint(event), viewport.value)?.id ?? null)
}

// Keep the whole tree in view while it loads. Once the user takes over, only keep the same spot
// centered when the size changes, e.g. in fullscreen.
watch([visibleNodes, width, height], ([, newWidth, newHeight], [, oldWidth, oldHeight]) => {
  if (!hasMoved.value && !selectedNode.value) {
    if (newWidth > 0) fit()
  } else if (newWidth !== oldWidth || newHeight !== oldHeight) {
    panBy((newWidth - oldWidth) / 2, (newHeight - oldHeight) / 2)
  }
})

/** The package an arrow key leads to: across depths with left/right, within a depth with up/down */
function getNodeInDirection(key: string): DependencyTreeNode | undefined {
  const current = selectedNode.value
  if (!current) return visibleNodes.value[0]?.children[0]
  if (key === 'ArrowLeft') return current.parent?.parent ? current.parent : undefined
  if (key === 'ArrowRight') return current.children[0]

  const sameDepth = visibleNodes.value.filter(node => node.depth === current.depth)
  return sameDepth[sameDepth.indexOf(current) + (key === 'ArrowUp' ? -1 : 1)]
}

function reveal(node: DependencyTreeNode) {
  const screen = toScreen(node, viewport.value)
  const targetX = Math.max(REVEAL_MARGIN, Math.min(screen.x, width.value / 2))
  const targetY = Math.max(REVEAL_MARGIN, Math.min(screen.y, height.value - REVEAL_MARGIN))
  if (targetX !== screen.x || targetY !== screen.y) panBy(targetX - screen.x, targetY - screen.y)
}

// Packages move when branches are hidden or shown, so the previous position is meaningless
watch(vulnerableOnly, () => {
  fit()
  if (selectedNode.value) reveal(selectedNode.value)
})

function onArrowKey(event: KeyboardEvent) {
  const node = getNodeInDirection(event.key)
  if (!node) return
  selectedId.value = node.id
  reveal(node)
}

function selectExpanded() {
  const node = visibleNodes.value.find(({ id }) => id === selectedNode.value?.expandedId)
  if (!node) return
  selectedId.value = node.id
  reveal(node)
  // The card is replaced, so its button can't keep the focus
  canvasRef.value?.focus({ preventScroll: true })
}

function closeCard() {
  selectedId.value = null
  canvasRef.value?.focus({ preventScroll: true })
}

/** Virtual element covering the selected package on the canvas */
const cardAnchor = computed(() => {
  const node = selectedNode.value
  const canvas = canvasRef.value
  if (!node || !canvas) return null

  const start = toScreen(node, viewport.value)
  const end = toScreen({ x: getLabel(node).end, y: node.y }, viewport.value)
  return {
    contextElement: canvas,
    getBoundingClientRect() {
      const rect = canvas.getBoundingClientRect()
      return new DOMRect(rect.left + start.x, rect.top + start.y, end.x - start.x, 0)
    },
  }
})

const { floatingStyles, placement } = useFloating(cardAnchor, cardRef, {
  placement: 'right',
  transform: false,
  whileElementsMounted: autoUpdate,
  middleware: [
    offset(CARD_OFFSET),
    flip({ crossAxis: false, fallbackPlacements: ['left', 'bottom', 'top'] }),
    shift({ padding: 8, crossAxis: true, limiter: limitShift() }),
  ],
})

function draw() {
  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx || !colors.value) return

  // Resizing clears the canvas, so only do it when needed
  const pixelWidth = Math.round(width.value * pixelRatio.value)
  const pixelHeight = Math.round(height.value * pixelRatio.value)
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight

  ctx.setTransform(pixelRatio.value, 0, 0, pixelRatio.value, 0, 0)
  drawDependencyTree(ctx, visibleNodes.value, {
    viewport: viewport.value,
    width: width.value,
    height: height.value,
    colors: colors.value,
    fontFamily: getComputedStyle(canvas).fontFamily,
    selectedId: selectedId.value,
    hoveredId: hoveredId.value,
    connectorLength: placement.value === 'right' ? CARD_OFFSET : 0,
  })
}

let frame = 0
function requestDraw() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(draw)
}

watch(
  [visibleNodes, viewport, width, height, pixelRatio, colors, selectedId, hoveredId, placement],
  requestDraw,
)

onMounted(() => {
  requestDraw()
  // Canvas text does not update by itself once a web font is available
  useEventListener(document.fonts, 'loadingdone', requestDraw)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <div
    ref="containerRef"
    class="relative overflow-hidden bg-bg"
    :class="{ 'border border-border rounded-lg': !isFullscreen }"
    @keydown.esc="!$event.defaultPrevented && selectedNode && closeCard()"
  >
    <canvas
      ref="canvasRef"
      class="absolute inset-0 w-full h-full font-mono touch-none select-none rounded-[inherit] focus-visible:outline-accent/70 focus-visible:outline-2 focus-visible:-outline-offset-2"
      :class="
        hoveredId !== null ? 'cursor-pointer' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
      "
      tabindex="0"
      role="application"
      :aria-label="$t('deps_tree.canvas.label', { name: nodes[0]?.name })"
      :aria-describedby="hintId"
      @pointermove="onPointerMove"
      @pointerleave="hoveredId = null"
      @keydown.up.down.left.right.prevent="onArrowKey"
    />
    <p :id="hintId" class="sr-only">{{ $t('deps_tree.canvas.hint') }}</p>
    <p class="sr-only" role="status">
      <template v-if="selectedNode">
        {{
          selectedNode.version ? `${selectedNode.name}@${selectedNode.version}` : selectedNode.name
        }}
        <template v-if="selectedNode.vulnerabilities.length > 0">
          {{
            $t('package.dependencies.vulnerabilities_count', {
              count: selectedNode.vulnerabilities.length,
            })
          }}
        </template>
      </template>
    </p>

    <div
      v-if="selectedNode"
      ref="cardRef"
      class="z-2 w-md max-w-[calc(100%-1rem)]"
      :style="floatingStyles"
    >
      <DepsTreePackageCard
        :key="selectedNode.id"
        class="max-h-80 overflow-y-auto"
        :node="selectedNode"
        @close="closeCard"
        @expand="selectExpanded"
      />
    </div>

    <div
      v-if="hasVulnerabilities"
      class="absolute top-3 inset-is-3 z-1 px-2 py-1.5 bg-bg rounded-md"
    >
      <SettingsToggle
        v-model="vulnerableOnly"
        :label="$t('deps_tree.canvas.vulnerable_only')"
        justify="start"
        reverse-order
      />
    </div>

    <div class="absolute bottom-3 inset-ie-3 z-1 flex gap-1 bg-bg rounded-md">
      <ButtonBase
        classicon="i-lucide:zoom-in"
        :aria-label="$t('deps_tree.canvas.zoom_in')"
        @click="zoomBy(ZOOM_STEP)"
      />
      <ButtonBase
        classicon="i-lucide:zoom-out"
        :aria-label="$t('deps_tree.canvas.zoom_out')"
        @click="zoomBy(1 / ZOOM_STEP)"
      />
      <ButtonBase
        classicon="i-lucide:focus"
        :aria-label="$t('deps_tree.canvas.fit')"
        @click="fit"
      />
      <ButtonBase
        v-if="canFullscreen"
        :classicon="isFullscreen ? 'i-lucide:minimize' : 'i-lucide:maximize'"
        :aria-label="$t('package.trends.toggle_fullscreen')"
        @click="toggleFullscreen"
      />
    </div>
  </div>
</template>
