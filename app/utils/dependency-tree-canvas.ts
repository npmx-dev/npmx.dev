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

/** CSS colors the tree is drawn with, for `useResolvedColors` */
export const TREE_COLORS = {
  fg: 'var(--fg)',
  fgMuted: 'var(--fg-muted)',
  fgSubtle: 'var(--fg-subtle)',
  fgError: 'var(--fg-error)',
  accent: 'var(--accent)',
  borderHover: 'var(--border-hover)',
  labelError: 'color-mix(in oklab, var(--fg-error) 75%, var(--fg))',
  labelErrorActive: 'color-mix(in oklab, var(--fg-error) 55%, var(--fg))',
  labelAccentActive: 'color-mix(in oklab, var(--accent) 75%, var(--fg))',
}

export type TreeColors = Record<keyof typeof TREE_COLORS, string>

interface DrawOptions extends CanvasSize {
  viewport: CanvasViewport
  colors: TreeColors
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

/** Smallest scale used to fit a tree; larger trees start centered on the root instead */
const MIN_FIT_SCALE = 0.25
const FIT_PADDING = 32
const HIT_RADIUS = 10
/** Opacity of the branches leading to a highlighted package; their labels stay opaque */
const PATH_ALPHA = 0.6

function truncate(text: string, maxLength = MAX_NAME_LENGTH): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text
}

/** Label geometry in tree coordinates */
export function getLabel(node: DependencyTreeNode) {
  const name = truncate(node.name)
  const iconLength = node.expandedId === null ? 0 : REPEAT_ICON_LENGTH
  const maxVersionLength = MAX_LABEL_LENGTH - name.length - iconLength
  const version = node.version ? truncate(`@${node.version}`, maxVersionLength) : ''
  const x = node.x + LABEL_OFFSET
  const versionX = x + name.length * FONT_SIZE * GLYPH_RATIO
  const width = (name.length + version.length) * FONT_SIZE * GLYPH_RATIO
  const contentEnd = x + width + iconLength * FONT_SIZE * GLYPH_RATIO
  // The icon is as large as the text and ends where its reserved space does
  const iconX = iconLength > 0 ? contentEnd - FONT_SIZE : null
  return { name, version, x, versionX, iconX, width, end: contentEnd + 6 }
}

/** Right edge of what is always drawn for a node; its outgoing edges start here. */
function getNodeEnd(node: DependencyTreeNode): number {
  return node.parent ? getLabel(node).end : node.x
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
    const end = toScreen({ x: getNodeEnd(node), y: node.y }, viewport)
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
    const startX = getNodeEnd(node.parent)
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
  ctx.fillStyle = colors.fg
  ctx.fillText(name, nameX, root.y)
  ctx.fillText('.', nameX - glyphWidth * 2, root.y)
  ctx.fillStyle = colors.accent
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

interface DrawState extends DrawOptions {
  /** Highlighted packages and their ancestors */
  pathIds: Set<string>
}

function isHighlighted(node: DependencyTreeNode, { selectedId, hoveredId }: DrawOptions): boolean {
  return node.id === selectedId || node.id === hoveredId
}

function getPathIds(nodes: DependencyTreeNode[], options: DrawOptions) {
  const ids = new Set<string>()
  for (const node of nodes) {
    if (!node.parent || !isHighlighted(node, options)) continue
    for (let current: DependencyTreeNode | null = node; current?.parent; current = current.parent) {
      ids.add(current.id)
    }
  }
  return ids
}

function drawDot(ctx: CanvasRenderingContext2D, node: DependencyTreeNode, options: DrawOptions) {
  const { viewport, colors } = options
  const isVulnerable = node.vulnerabilities.length > 0
  const size = isVulnerable || isHighlighted(node, options) ? 5 : 3
  const radius = Math.max(size * viewport.scale, isVulnerable ? 3 : 1.5)

  ctx.fillStyle = node.hasVulnerablePath ? colors.fgError : colors.fgSubtle
  ctx.beginPath()
  ctx.arc(node.x, node.y, radius / viewport.scale, 0, Math.PI * 2)
  ctx.fill()
}

function drawLabel(ctx: CanvasRenderingContext2D, node: DependencyTreeNode, options: DrawState) {
  if (!node.parent) return
  const { colors } = options
  const label = getLabel(node)
  const isActive = isHighlighted(node, options)
  // Highlighted packages and their ancestors; opaque, as translucent text loses too much contrast
  const isOnPath = options.pathIds.has(node.id)
  const isVulnerable = node.vulnerabilities.length > 0

  // Each package on the path is red when anything below it is vulnerable
  let highlightColor: string
  if (node.hasVulnerablePath) {
    highlightColor = isActive ? colors.labelErrorActive : colors.labelError
  } else {
    highlightColor = isActive ? colors.labelAccentActive : colors.accent
  }
  const defaultColor = label.iconX === null ? colors.fg : colors.fgMuted

  ctx.fillStyle = isOnPath || isVulnerable ? highlightColor : defaultColor
  ctx.fillText(label.name, label.x, node.y)
  if (label.version) {
    ctx.fillStyle = isOnPath || isVulnerable ? highlightColor : colors.fgMuted
    ctx.fillText(label.version, label.versionX, node.y)
  }
}

/** Draw what some labels have besides text: repeat icon, deprecation strikethrough, connector */
function drawLabelExtras(
  ctx: CanvasRenderingContext2D,
  node: DependencyTreeNode,
  { viewport, colors, selectedId, connectorLength }: DrawOptions,
) {
  const hasConnector = node.id === selectedId && connectorLength > 0
  if (!node.parent || (node.expandedId === null && !node.deprecated && !hasConnector)) return
  const label = getLabel(node)

  if (label.iconX !== null) {
    drawRepeatIcon(ctx, label.iconX, node.y, FONT_SIZE, colors.fgMuted)
  }
  if (node.deprecated) {
    drawLine(ctx, label.x, label.x + label.width, node.y, colors.fgError)
  }
  if (hasConnector) {
    const color = node.vulnerabilities.length > 0 ? colors.fgError : colors.borderHover
    drawLine(ctx, label.end, label.end + connectorLength / viewport.scale, node.y, color)
  }
}

/** Draw the visible part of the tree. Expects a context scaled to CSS pixels. */
export function drawDependencyTree(
  ctx: CanvasRenderingContext2D,
  nodes: DependencyTreeNode[],
  options: DrawOptions,
) {
  const { viewport, width, height, colors, fontFamily } = options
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
    ctx.strokeStyle = isVulnerable ? colors.fgError : colors.borderHover
    drawEdges(
      ctx,
      nodes.filter(node => node.hasVulnerablePath === isVulnerable),
      options,
    )
  }

  // Branches leading to the highlighted packages go over the others
  const pathIds = getPathIds(nodes, options)
  if (pathIds.size > 0) {
    ctx.lineWidth = 1.5 / scale
    ctx.globalAlpha = PATH_ALPHA
    for (const isVulnerable of [false, true]) {
      ctx.strokeStyle = isVulnerable ? colors.fgError : colors.accent
      drawEdges(
        ctx,
        nodes.filter(node => pathIds.has(node.id) && node.hasVulnerablePath === isVulnerable),
        options,
      )
    }
    ctx.globalAlpha = 1
  }
  const state: DrawState = { ...options, pathIds }

  const visibleNodes = nodes.filter(node => {
    const screen = toScreen(node, viewport)
    return (
      screen.x >= -TREE_COLUMN_WIDTH * scale &&
      screen.x <= width + HIT_RADIUS &&
      screen.y >= -TREE_ROW_HEIGHT &&
      screen.y <= height + TREE_ROW_HEIGHT
    )
  })

  // Draw text in a separate cycle to optimise performance
  ctx.font = `${FONT_SIZE}px ${fontFamily}`
  for (const drawPart of [drawDot, drawLabel, drawLabelExtras]) {
    for (const node of visibleNodes) {
      ctx.globalAlpha = node.status === 'pending' ? 0.5 : 1
      drawPart(ctx, node, state)
    }
  }
  ctx.globalAlpha = 1
  drawRootLabel(ctx, root, options)

  ctx.restore()
}
