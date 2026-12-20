import type { DependencyTreeNode } from '~/utils/dependency-tree'
import { TREE_COLUMN_WIDTH, TREE_ROW_HEIGHT } from '~/utils/dependency-tree'

export interface CanvasPoint {
  x: number
  y: number
}

/** Maps tree coordinates to the screen: `screen = tree * scale + offset` */
export interface CanvasViewport extends CanvasPoint {
  scale: number
}

interface CanvasSize {
  width: number
  height: number
}

interface DrawOptions extends CanvasSize {
  viewport: CanvasViewport
  colors: Record<string, string>
  fontFamily: string
  selectedId: string | null
  hoveredId: string | null
  /** Length of the line from the selected package to its card, in screen pixels */
  connectorLength: number
}

export function toScreen({ x, y }: CanvasPoint, viewport: CanvasViewport): CanvasPoint {
  return { x: x * viewport.scale + viewport.x, y: y * viewport.scale + viewport.y }
}

const FONT_SIZE = 12
const ROOT_FONT_SIZE = 48
/** Advance width of a monospace glyph relative to the font size */
const GLYPH_RATIO = 0.6
const LABEL_OFFSET = 10
const MAX_NAME_LENGTH = 30
/** Including the version, which gets the space its name leaves; has to fit in a tree column */
const MAX_LABEL_LENGTH = 43
const ROOT_PREFIX = './'
/** Lucide's arrow-up-right; follows the label of a package whose dependencies are shown elsewhere */
const REPEAT_ICON_PATH = 'M7 7h10v10M7 17 17 7'
const REPEAT_ICON_VIEWBOX = 24
/** Label characters the icon takes the place of, including the gap before it */
const REPEAT_ICON_LENGTH = 2

/** Below this scale labels are unreadable, so only the shape of the tree is drawn */
const MIN_LABEL_SCALE = 0.6
/** Smallest scale used to fit a tree; larger trees start centered on the root instead */
const MIN_FIT_SCALE = 0.25
const FIT_PADDING = 32
const HIT_RADIUS = 10

function truncate(text: string, maxLength = MAX_NAME_LENGTH): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text
}

/** Label geometry in tree coordinates. When zoomed out, labels keep their size on screen. */
export function getLabel(node: DependencyTreeNode, scale: number) {
  const unit = scale < MIN_LABEL_SCALE ? 1 / scale : 1
  const name = truncate(node.name)
  const iconLength = node.expandedId === null ? 0 : REPEAT_ICON_LENGTH
  const maxVersionLength = MAX_LABEL_LENGTH - name.length - iconLength
  const version = node.version ? truncate(`@${node.version}`, maxVersionLength) : ''
  const fontSize = FONT_SIZE * unit
  const x = node.x + LABEL_OFFSET * unit
  const versionX = x + name.length * fontSize * GLYPH_RATIO
  const width = (name.length + version.length) * fontSize * GLYPH_RATIO
  const contentEnd = x + width + iconLength * fontSize * GLYPH_RATIO
  // The icon is as large as the text and ends where its reserved space does
  const iconX = iconLength > 0 ? contentEnd - fontSize : null
  return { name, version, fontSize, x, versionX, iconX, width, end: contentEnd + 6 * unit }
}

/** Right edge of what is always drawn for a node; its outgoing edges start here. */
function getNodeEnd(node: DependencyTreeNode, scale: number): number {
  return !node.parent || scale < MIN_LABEL_SCALE ? node.x : getLabel(node, scale).end
}

export function fitTree(
  nodes: DependencyTreeNode[],
  { width, height }: CanvasSize,
): CanvasViewport {
  const root = nodes[0]
  if (!root) return { x: 0, y: 0, scale: 1 }

  const rootLabelLength = ROOT_PREFIX.length + truncate(root.name).length
  const left = -(rootLabelLength * ROOT_FONT_SIZE * GLYPH_RATIO + LABEL_OFFSET)
  let right = 0
  let bottom = 0
  for (const node of nodes) {
    right = Math.max(right, node.x + TREE_COLUMN_WIDTH)
    bottom = Math.max(bottom, node.y)
  }

  const fitScale = Math.min(
    (width - FIT_PADDING * 2) / (right - left),
    (height - FIT_PADDING * 2) / (bottom + TREE_ROW_HEIGHT),
  )
  const scale = Math.min(1, Math.max(MIN_FIT_SCALE, fitScale))

  return {
    x: Math.max(FIT_PADDING, (width - (right - left) * scale) / 2) - left * scale,
    y: height / 2 - (fitScale < scale ? root.y : bottom / 2) * scale,
    scale,
  }
}

/** Find the package under a screen point; the root is not a package and never matches. */
export function findNodeAt(
  nodes: DependencyTreeNode[],
  point: CanvasPoint,
  viewport: CanvasViewport,
): DependencyTreeNode | null {
  let closest: DependencyTreeNode | null = null
  let closestDistance = HIT_RADIUS

  for (const node of nodes) {
    if (!node.parent) continue
    const start = toScreen(node, viewport)
    const end = toScreen({ x: getNodeEnd(node, viewport.scale), y: node.y }, viewport)
    const dx = Math.max(start.x - point.x, 0, point.x - end.x)
    const distance = Math.hypot(dx, start.y - point.y)
    if (distance < closestDistance) {
      closest = node
      closestDistance = distance
    }
  }

  return closest
}

function drawEdges(
  ctx: CanvasRenderingContext2D,
  nodes: DependencyTreeNode[],
  { viewport, width, height }: DrawOptions,
) {
  ctx.beginPath()
  for (const node of nodes) {
    if (!node.parent) continue
    const startX = getNodeEnd(node.parent, viewport.scale)
    const startY = node.parent.y

    const start = toScreen({ x: startX, y: startY }, viewport)
    const end = toScreen(node, viewport)
    const isVisible =
      end.x >= 0 &&
      start.x <= width &&
      Math.max(start.y, end.y) >= 0 &&
      Math.min(start.y, end.y) <= height
    if (!isVisible) continue

    const middleX = (startX + node.x) / 2
    ctx.moveTo(startX, startY)
    ctx.bezierCurveTo(middleX, startY, middleX, node.y, node.x, node.y)
  }
  ctx.stroke()
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  startX: number,
  endX: number,
  y: number,
  color: string,
) {
  ctx.strokeStyle = color
  ctx.beginPath()
  ctx.moveTo(startX, y)
  ctx.lineTo(endX, y)
  ctx.stroke()
}

function drawRootLabel(
  ctx: CanvasRenderingContext2D,
  root: DependencyTreeNode,
  { colors, fontFamily }: DrawOptions,
) {
  const glyphWidth = ROOT_FONT_SIZE * GLYPH_RATIO
  const name = truncate(root.name)
  const nameX = root.x - LABEL_OFFSET - name.length * glyphWidth

  ctx.font = `500 ${ROOT_FONT_SIZE}px ${fontFamily}`
  ctx.fillStyle = colors.fg!
  ctx.fillText(name, nameX, root.y)
  ctx.fillText('.', nameX - glyphWidth * 2, root.y)
  ctx.fillStyle = colors.accent!
  ctx.fillText('/', nameX - glyphWidth, root.y)
}

let repeatIcon: Path2D | undefined

function drawRepeatIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  centerY: number,
  size: number,
  color: string,
) {
  // Path2D only exists in the browser, so it can't be created when this module is loaded
  repeatIcon ??= new Path2D(REPEAT_ICON_PATH)
  ctx.save()
  ctx.translate(x, centerY - size / 2)
  ctx.scale(size / REPEAT_ICON_VIEWBOX, size / REPEAT_ICON_VIEWBOX)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(repeatIcon)
  ctx.restore()
}

function isActive(node: DependencyTreeNode, { selectedId, hoveredId }: DrawOptions): boolean {
  return node.id === selectedId || node.id === hoveredId
}

function drawNode(ctx: CanvasRenderingContext2D, node: DependencyTreeNode, options: DrawOptions) {
  const { viewport, colors, fontFamily, selectedId, connectorLength } = options
  const { scale } = viewport
  const isVulnerable = node.vulnerabilities.length > 0
  const isHighlighted = isActive(node, options)
  const radius = Math.max((isVulnerable || isHighlighted ? 5 : 3) * scale, isVulnerable ? 3 : 1.5)

  ctx.globalAlpha = node.status === 'pending' ? 0.5 : 1
  ctx.fillStyle = node.hasVulnerablePath ? colors.fgError! : colors.fgSubtle!
  ctx.beginPath()
  ctx.arc(node.x, node.y, radius / scale, 0, Math.PI * 2)
  ctx.fill()

  if (node.parent && (isHighlighted || scale >= MIN_LABEL_SCALE)) {
    const label = getLabel(node, scale)
    if (isHighlighted) {
      // Keep edges from running through a label shown on top of a zoomed out tree
      ctx.fillStyle = colors.bg!
      ctx.fillRect(label.x, node.y - label.fontSize / 2, label.end - label.x, label.fontSize)
    }
    ctx.font = `${label.fontSize}px ${fontFamily}`
    const defaultColor = label.iconX === null ? colors.fg! : colors.fgMuted!
    ctx.fillStyle = isVulnerable ? colors.fgError! : isHighlighted ? colors.accent! : defaultColor
    ctx.fillText(label.name, label.x, node.y)
    if (label.version) {
      ctx.fillStyle = colors.fgMuted!
      ctx.fillText(label.version, label.versionX, node.y)
    }
    if (label.iconX !== null) {
      drawRepeatIcon(ctx, label.iconX, node.y, label.fontSize, colors.fgMuted!)
    }

    if (node.deprecated) {
      drawLine(ctx, label.x, label.x + label.width, node.y, colors.fgError!)
    }
    if (node.id === selectedId && connectorLength > 0) {
      const color = isVulnerable ? colors.fgError! : colors.borderHover!
      drawLine(ctx, label.end, label.end + connectorLength / scale, node.y, color)
    }
  }
  ctx.globalAlpha = 1
}

/** Draw the visible part of the tree. Expects a context scaled to CSS pixels. */
export function drawDependencyTree(
  ctx: CanvasRenderingContext2D,
  nodes: DependencyTreeNode[],
  options: DrawOptions,
) {
  const { viewport, width, height, colors } = options
  const { x, y, scale } = viewport
  const root = nodes[0]

  ctx.clearRect(0, 0, width, height)
  if (!root) return

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'

  // Vulnerable paths go last so they stay on top
  for (const isVulnerable of [false, true]) {
    ctx.lineWidth = (isVulnerable ? 1.5 : 1) / scale
    ctx.strokeStyle = isVulnerable ? colors.fgError! : colors.borderHover!
    drawEdges(
      ctx,
      nodes.filter(node => node.hasVulnerablePath === isVulnerable),
      options,
    )
  }

  const activeNodes: DependencyTreeNode[] = []
  for (const node of nodes) {
    if (isActive(node, options)) {
      activeNodes.push(node)
      continue
    }
    const screen = toScreen(node, viewport)
    const isVisible =
      screen.x >= -TREE_COLUMN_WIDTH * scale &&
      screen.x <= width + HIT_RADIUS &&
      screen.y >= -TREE_ROW_HEIGHT &&
      screen.y <= height + TREE_ROW_HEIGHT
    if (isVisible) drawNode(ctx, node, options)
  }
  // Active packages go last so their labels stay on top of their neighbours
  for (const node of activeNodes) drawNode(ctx, node, options)
  drawRootLabel(ctx, root, options)

  ctx.restore()
}
