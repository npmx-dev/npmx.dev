export interface BloomNode {
  /** The direction the node belongs in, which keeps all sides equally full. */
  angle: number
  /** Where the node rests, as a distance from the center once the bloom is stretched to a circle. */
  distance: number
  /** Where the node was one step earlier, to draw frames that fall between two steps. */
  previous: { radius: number; x: number; y: number }
  radius: number
  targetRadius: number
  x: number
  y: number
}

export interface BloomSize {
  height: number
  width: number
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const FILL_RATIO = 0.5
const PACKING_DENSITY = 0.95
const SCALE_SEARCH_STEPS = 24
const MIN_RADIUS = 2.5
const MAX_RADIUS_RATIO = 0.17
const NODE_GAP = 1.5
const PULL = 0.07
const TURN = 0.03
const HIDDEN_RADIUS = 0.3
const GROWTH = 0.22
const COLLISION_PASSES = 3
const SETTLED_DISTANCE = 0.05
const COOLING = 0.975
const MIN_HEAT = 0.01
const EARLY_BOOST = 0.75
const EDGE_PULL = 0.2
const EDGE_MARGIN = 5
const MIN_EDGE_STEP = 10

/** Spreads nodes evenly around the center, so neighbors in the list end up apart. */
export function createBloomNodes(count: number, size: BloomSize): BloomNode[] {
  return Array.from({ length: count }, (_, index) => {
    const node: BloomNode = {
      angle: index * GOLDEN_ANGLE,
      distance: 0,
      previous: { radius: 0, x: 0, y: 0 },
      radius: 0,
      targetRadius: 0,
      x: 0,
      y: 0,
    }
    placeAtEdge(node, size)
    return node
  })
}

/**
 * Sets the size and resting place of every node. A node's area stands for its points, and the
 * largest nodes rest in the middle. `scalePoints` are the points that fill the whole bloom. While
 * only some of them are earned, nodes are larger than they end up, so the space is used early on.
 */
export function setBloomTargets(
  nodes: BloomNode[],
  points: number[],
  size: BloomSize,
  scalePoints: number[] = points,
) {
  const earned = sum(points)
  const boost = earned > 0 ? Math.max(sum(scalePoints) / earned, 1) ** EARLY_BOOST : 1
  const scale = Math.min(findScale(scalePoints, size) * boost, getMaxScale(points, size))

  for (const [index, node] of nodes.entries()) {
    node.targetRadius = getRadius(points[index] ?? 0, scale)
  }

  let innerArea = 0
  for (const node of nodes.toSorted((a, b) => b.targetRadius - a.targetRadius)) {
    const area = getArea(node.targetRadius)
    node.distance = Math.sqrt((innerArea + area / 2) / (Math.PI * PACKING_DENSITY))
    if (innerArea === 0) node.distance = 0
    innerArea += area
  }
}

/**
 * Moves the bloom one frame forward. Heat is how strongly nodes are pulled to their resting place,
 * from 1 down to 0. Returns the heat for the next frame, which is 0 once nothing moves anymore.
 */
export function stepBloom(nodes: BloomNode[], size: BloomSize, heat: number): number {
  const stretch = Math.sqrt(size.width / size.height)

  for (const node of nodes) {
    node.previous = { radius: node.radius, x: node.x, y: node.y }
    node.radius += (node.targetRadius - node.radius) * GROWTH
    if (node.targetRadius === 0 && node.radius < HIDDEN_RADIUS) placeAtEdge(node, size)
    else pullHome(node, stretch, heat)
  }

  const visible = nodes.filter(node => node.radius > 0.1)
  for (let pass = 0; pass < COLLISION_PASSES; pass++) separateNodes(visible)

  for (const node of visible) keepInside(node, size)

  const isMoving = nodes.some(node => {
    const { previous } = node
    return (
      Math.abs(node.x - previous.x) > SETTLED_DISTANCE ||
      Math.abs(node.y - previous.y) > SETTLED_DISTANCE ||
      Math.abs(node.radius - previous.radius) > SETTLED_DISTANCE
    )
  })

  return isMoving && heat > MIN_HEAT ? heat * COOLING : 0
}

/** Skips the animation. A lower `cooling` takes fewer steps, but leaves nodes less tidy. */
export function settleBloom(nodes: BloomNode[], size: BloomSize, cooling = 1) {
  let heat = 1
  while (heat > 0) heat = stepBloom(nodes, size, heat) * cooling
}

/** Where a node is between its previous step, at 0, and its current one, at 1. */
export function getBloomNodeAt({ previous, radius, x, y }: BloomNode, progress: number) {
  return {
    radius: previous.radius + (radius - previous.radius) * progress,
    x: previous.x + (x - previous.x) * progress,
    y: previous.y + (y - previous.y) * progress,
  }
}

export function findBloomNode(nodes: BloomNode[], x: number, y: number, reach = 4): number | null {
  let closest: number | null = null
  let closestDistance = reach

  for (const [index, node] of nodes.entries()) {
    if (node.targetRadius === 0) continue
    const distance = Math.hypot(node.x - x, node.y - y) - node.radius
    if (distance < closestDistance) {
      closest = index
      closestDistance = distance
    }
  }

  return closest
}

/** The smallest nodes keep a minimum size, so the scale that fills the bloom has to be searched for. */
function findScale(points: number[], size: BloomSize): number {
  const available = size.width * size.height * FILL_RATIO
  let low = 0
  let high = getMaxScale(points, size)

  for (let step = 0; step < SCALE_SEARCH_STEPS; step++) {
    const middle = (low + high) / 2
    const area = sum(points.map(value => getArea(getRadius(value, middle))))
    if (area > available) high = middle
    else low = middle
  }

  return low
}

/** The scale that brings the largest node to the largest allowed size. */
function getMaxScale(points: number[], { height, width }: BloomSize): number {
  return (Math.min(width, height) * MAX_RADIUS_RATIO) ** 2 / Math.max(...points, 1)
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

function getRadius(points: number, scale: number): number {
  return points > 0 ? Math.max(Math.sqrt(points * scale), MIN_RADIUS) : 0
}

function getArea(radius: number): number {
  return radius > 0 ? Math.PI * (radius + NODE_GAP / 2) ** 2 : 0
}

/** Hidden nodes wait where they will appear, wherever the bloom has been in the meantime. */
function placeAtEdge(node: BloomNode, { height, width }: BloomSize) {
  node.radius = 0
  node.x = (Math.cos(node.angle) * width) / 3
  node.y = (Math.sin(node.angle) * height) / 3
}

function pullHome(node: BloomNode, stretch: number, heat: number) {
  const roundX = node.x / stretch
  const roundY = node.y * stretch
  const current = Math.hypot(roundX, roundY) || 1
  const closer = 1 + ((node.distance - current) / current) * PULL * heat
  const homeX = Math.cos(node.angle) * node.distance
  const homeY = Math.sin(node.angle) * node.distance
  const turn = TURN * heat
  node.x = (roundX * closer * (1 - turn) + homeX * turn) * stretch
  node.y = (roundY * closer * (1 - turn) + homeY * turn) / stretch
}

function separateNodes(nodes: BloomNode[]) {
  for (let a = 0; a < nodes.length; a++) {
    const first = nodes[a]!
    for (let b = a + 1; b < nodes.length; b++) {
      const second = nodes[b]!
      const reach = first.radius + second.radius + NODE_GAP
      const dx = second.x - first.x
      if (dx > reach || dx < -reach) continue
      const dy = second.y - first.y
      if (dy > reach || dy < -reach) continue
      const squared = dx * dx + dy * dy
      if (squared >= reach * reach) continue

      const distance = Math.sqrt(squared) || 0.01
      const overlap = (reach - distance) / distance
      const firstShare = second.radius ** 2 / (first.radius ** 2 + second.radius ** 2)
      first.x -= dx * overlap * firstShare
      first.y -= dy * overlap * firstShare
      second.x += dx * overlap * (1 - firstShare)
      second.y += dy * overlap * (1 - firstShare)
    }
  }
}

function keepInside(node: BloomNode, { height, width }: BloomSize) {
  node.x = limit(node.x, Math.max(width / 2 - node.radius - EDGE_MARGIN, 0))
  node.y = limit(node.y, Math.max(height / 2 - node.radius - EDGE_MARGIN, 0))
}

/** Nodes far outside ease back in, so they fly instead of jump when the bloom gets a new place. */
function limit(value: number, max: number): number {
  const excess = Math.max(Math.abs(value) - max, 0)
  const step = Math.max(excess * EDGE_PULL, MIN_EDGE_STEP)
  return value - Math.sign(value) * Math.min(excess, step)
}
