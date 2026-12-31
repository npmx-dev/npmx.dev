import type { BloomNode } from '#shared/utils/contributor-bloom'
import { describe, expect, it } from 'vite-plus/test'
import {
  createBloomNodes,
  findBloomNode,
  getBloomNodeAt,
  setBloomTargets,
  settleBloom,
  stepBloom,
} from '#shared/utils/contributor-bloom'

const SIZE = { height: 400, width: 800 }
const POINTS = Array.from({ length: 200 }, (_, index) => 1000 / (index + 1))

function createSettledBloom(points = POINTS, scalePoints = points) {
  const nodes = createBloomNodes(points.length, SIZE)
  setBloomTargets(nodes, points, SIZE, scalePoints)
  settleBloom(nodes, SIZE)
  return nodes
}

function getLargestOverlap(nodes: BloomNode[]) {
  const overlaps = nodes.flatMap((first, index) =>
    nodes
      .slice(index + 1)
      .map(
        second => first.radius + second.radius - Math.hypot(first.x - second.x, first.y - second.y),
      ),
  )
  return Math.max(...overlaps)
}

describe('contributor bloom', () => {
  it.each([
    ['a few large nodes', Array.from({ length: 60 }, (_, index) => 300 / (index + 1))],
    ['many equal nodes', Array.from({ length: 500 }, () => 1)],
    ['a mix', POINTS],
  ])('keeps %s inside the frame', (_, points) => {
    for (const { radius, x, y } of createSettledBloom(points)) {
      expect(Math.abs(x) + radius).toBeLessThanOrEqual(SIZE.width / 2)
      expect(Math.abs(y) + radius).toBeLessThanOrEqual(SIZE.height / 2)
    }
  })

  it('leaves no visible overlap', () => {
    expect(getLargestOverlap(createSettledBloom())).toBeLessThan(1)
  })

  it('leaves no visible overlap after the space grew', () => {
    const points = Array.from({ length: 400 }, (_, index) =>
      index < 60 ? 1400 / (index + 1) ** 0.8 : 1 + (index % 7),
    )
    const nodes = createBloomNodes(points.length, SIZE)
    for (const size of [
      { height: 600, width: 1100 },
      { height: 740, width: 1872 },
    ]) {
      setBloomTargets(nodes, points, size)
      settleBloom(nodes, size)
    }

    expect(getLargestOverlap(nodes)).toBeLessThan(2)
  })

  it('leaves no wide gaps between large nodes', () => {
    const nodes = createSettledBloom()
    const gaps: number[] = []
    for (let x = -120; x <= 120; x += 4) {
      for (let y = -60; y <= 60; y += 4) {
        gaps.push(Math.min(...nodes.map(node => Math.hypot(node.x - x, node.y - y) - node.radius)))
      }
    }

    expect(Math.max(...gaps)).toBeLessThan(nodes[0]!.radius * 0.25)
  })

  it('leads nodes that will be large to the middle early on', () => {
    const nodes = createBloomNodes(3, SIZE)
    setBloomTargets(nodes, [10, 12, 12], SIZE, [1000, 12, 12])

    expect(nodes[0]!.distance).toBeLessThan(nodes[1]!.distance)
    expect(nodes[0]!.distance).toBeLessThan(nodes[2]!.distance)
  })

  it('sizes nodes by points and hides the ones without any', () => {
    const [large, small, none] = createSettledBloom([400, 100, 0])

    expect(large!.radius).toBeGreaterThan(small!.radius)
    expect(small!.radius).toBeGreaterThan(0)
    expect(none!.radius).toBe(0)
  })

  it('gives early contributors more room than their share', () => {
    const early = createSettledBloom([10, 10, ...POINTS.slice(2).map(() => 0)], POINTS)
    const complete = createSettledBloom([10, 10, ...POINTS.slice(2)], POINTS)

    expect(early[0]!.radius).toBeGreaterThan(complete[0]!.radius * 2)
  })

  it('draws between two steps', () => {
    const [node] = createBloomNodes(1, SIZE)
    Object.assign(node!, { previous: { radius: 0, x: 0, y: 10 }, radius: 4, x: 2, y: 20 })

    expect(getBloomNodeAt(node!, 0.5)).toEqual({ radius: 2, x: 1, y: 15 })
  })

  it('stays balanced after it moved and played again', () => {
    const nodes = createSettledBloom()
    for (const node of nodes) node.y += 300
    setBloomTargets(
      nodes,
      POINTS.map(() => 0),
      SIZE,
      POINTS,
    )
    settleBloom(nodes, SIZE)
    setBloomTargets(nodes, POINTS, SIZE)
    settleBloom(nodes, SIZE)

    const area = nodes.reduce((sum, { radius }) => sum + radius ** 2, 0)
    const centerY = nodes.reduce((sum, { radius, y }) => sum + y * radius ** 2, 0) / area
    expect(Math.abs(centerY)).toBeLessThan(SIZE.height * 0.05)
  })

  it('comes to rest', () => {
    const nodes = createBloomNodes(POINTS.length, SIZE)
    setBloomTargets(nodes, POINTS, SIZE)

    let heat = 1
    let steps = 0
    while (heat > 0 && steps < 1000) {
      heat = stepBloom(nodes, SIZE, heat)
      steps += 1
    }

    expect(heat).toBe(0)
  })

  it('finds the node under a point', () => {
    const nodes = createSettledBloom()
    const { x, y } = nodes[3]!

    expect(findBloomNode(nodes, x, y)).toBe(3)
    expect(findBloomNode(nodes, 5000, 5000)).toBeNull()
  })

  it('copes with an empty list', () => {
    expect(createSettledBloom([])).toEqual([])
  })
})
