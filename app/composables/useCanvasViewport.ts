import type { CanvasPoint, CanvasViewport } from '~/utils/dependency-tree-canvas'

const MIN_SCALE = 0.02
const MAX_SCALE = 3
/** Pointer travel, in pixels, before a press counts as a drag instead of a tap */
const DRAG_THRESHOLD = 4

interface CanvasViewportOptions {
  onTap: (point: CanvasPoint) => void
}

/** Pan (drag) and zoom (wheel, pinch) for a canvas, reporting presses that were not drags as taps. */
export function useCanvasViewport(
  canvas: Readonly<Ref<HTMLCanvasElement | null>>,
  { onTap }: CanvasViewportOptions,
) {
  const viewport = shallowRef<CanvasViewport>({ x: 0, y: 0, scale: 1 })
  /** True once the user has moved the canvas, so automatic fitting should stop */
  const hasMoved = shallowRef(false)
  const isDragging = shallowRef(false)

  const pointers = new Map<number, CanvasPoint>()
  let pressStart: CanvasPoint | null = null

  function toCanvasPoint(event: MouseEvent): CanvasPoint {
    const rect = canvas.value!.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function panBy(dx: number, dy: number) {
    const { x, y, scale } = viewport.value
    viewport.value = { x: x + dx, y: y + dy, scale }
    hasMoved.value = true
  }

  function zoomAt(point: CanvasPoint, factor: number) {
    const { x, y, scale } = viewport.value
    const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * factor))
    const ratio = nextScale / scale
    viewport.value = {
      x: point.x - (point.x - x) * ratio,
      y: point.y - (point.y - y) * ratio,
      scale: nextScale,
    }
    hasMoved.value = true
  }

  /** Center and spread of the pressed pointers: one finger pans, two fingers also zoom */
  function getGesture() {
    const [first, second] = pointers.values()
    if (!first) return null
    if (!second) return { center: first, distance: 0 }
    return {
      center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      distance: Math.hypot(first.x - second.x, first.y - second.y),
    }
  }

  useEventListener(canvas, 'pointerdown', event => {
    if (event.button !== 0 || pointers.size === 2) return
    const point = toCanvasPoint(event)
    canvas.value?.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, point)
    pressStart = pointers.size === 1 ? point : null
    isDragging.value = pointers.size > 1
  })

  useEventListener(canvas, 'pointermove', event => {
    if (!pointers.has(event.pointerId)) return
    const point = toCanvasPoint(event)

    if (!isDragging.value) {
      const travel = pressStart ? Math.hypot(point.x - pressStart.x, point.y - pressStart.y) : 0
      if (travel < DRAG_THRESHOLD) return
      isDragging.value = true
    }

    const before = getGesture()
    pointers.set(event.pointerId, point)
    const after = getGesture()
    if (!before || !after) return

    panBy(after.center.x - before.center.x, after.center.y - before.center.y)
    if (before.distance > 0 && after.distance > 0) {
      zoomAt(after.center, after.distance / before.distance)
    }
  })

  useEventListener(canvas, ['pointerup', 'pointercancel'], event => {
    if (!pointers.delete(event.pointerId) || pointers.size > 0) return
    if (!isDragging.value && event.type === 'pointerup') onTap(toCanvasPoint(event))
    isDragging.value = false
  })

  useEventListener(
    canvas,
    'wheel',
    event => {
      event.preventDefault()
      // Lines and pages scroll in much larger units than pixels; pinch gestures report tiny deltas
      const unit = event.deltaMode === 1 ? 0.05 : event.deltaMode ? 1 : 0.002
      zoomAt(toCanvasPoint(event), 2 ** (-event.deltaY * unit * (event.ctrlKey ? 10 : 1)))
    },
    { passive: false },
  )

  return { viewport, hasMoved, isDragging, toCanvasPoint, panBy, zoomAt }
}
