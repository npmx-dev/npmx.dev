import type { ContributionKind, ContributorStats } from '#shared/types/contributors'
import type { BloomSize } from '#shared/utils/contributor-bloom'
import { createBloomNodes, setBloomTargets, settleBloom } from '#shared/utils/contributor-bloom'
import { CONTRIBUTION_KINDS, getPoints, getTopKind } from '#shared/utils/contributor-stats'

const DOT_CAPACITY = 500
const CAPACITY_AREA = 200 * 132

// Images can't read the site's stylesheet, so these repeat the tokens in main.css.
const THEMES = {
  dark: {
    background: '#101010',
    dotOpacity: 0.6,
    foreground: '#fafafa',
    kinds: {
      community: '#9a45b5',
      features: '#4a9df5',
      fixes: '#e76624',
      upkeep: '#00a888',
    },
  },
  light: {
    background: '#fff',
    dotOpacity: 0.4,
    foreground: '#0a0a0a',
    kinds: {
      community: '#7a2f8f',
      features: '#257de0',
      fixes: '#e0601c',
      upkeep: '#00a080',
    },
  },
} satisfies Record<string, CrowdTheme>

/**
 * SVG with one equal dot per person around the origin. It grew like a tree: whoever joined first
 * is in the middle and newcomers are at the edge, so everyone has a place that is only theirs.
 */
export function createCrowd(everyone: ContributorStats[], login: string, area: BloomSize) {
  const contributors = everyone.toSorted((a, b) => a.joinedAt - b.joinedAt || a.rank - b.rank)

  // A larger bloom that is scaled down leaves room for everyone, however many there are.
  const capacity = (DOT_CAPACITY * area.width * area.height) / CAPACITY_AREA
  const scale = Math.max(Math.sqrt(contributors.length / capacity), 1)
  const size = { height: area.height * scale, width: area.width * scale }
  const nodes = createBloomNodes(contributors.length, size)
  setBloomTargets(
    nodes,
    contributors.map(() => 1),
    size,
  )
  settleBloom(nodes, size)

  const dots = nodes.map((node, index) => ({
    contributor: contributors[index]!,
    x: round(node.x / scale),
    y: round(node.y / scale),
  }))
  const highlighted = dots.find(({ contributor }) => contributor.login === login)
  const dotSize = round(((nodes[0]?.radius ?? 0) * 2) / scale)

  const layers = CONTRIBUTION_KINDS.map(kind => {
    const path = dots
      .filter(dot => dot !== highlighted && getTopKind(dot.contributor.days) === kind)
      .map(({ x, y }) => `M${x} ${y}h0`)
      .join('')
    return path ? `<path class="dots ${kind}" stroke-width="${dotSize}" d="${path}"/>` : ''
  })

  return [...layers, highlighted ? createHighlight(highlighted, area) : ''].join('')
}

/** An SVG image of everyone, sized by points like on the page. */
export function createBloomImage(contributors: ContributorStats[], size: BloomSize): string {
  const nodes = createBloomNodes(contributors.length, size)
  setBloomTargets(
    nodes,
    contributors.map(({ days }) => getPoints(days)),
    size,
  )
  settleBloom(nodes, size)

  const { kinds } = THEMES.dark
  const circles = nodes.map(
    ({ radius, x, y }, index) =>
      `<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}" fill="${kinds[getTopKind(contributors[index]!.days)]}"/>`,
  )

  return toDataUri(size, circles.join(''))
}

export function createCrowdImage(contributors: ContributorStats[], login: string, size: BloomSize) {
  // Leaves room for the ring around someone at the edge.
  const area = { height: size.height * 0.92, width: size.width * 0.92 }

  return toDataUri(
    size,
    `<style>${getCrowdStyles('dark')}</style>${createCrowd(contributors, login, area)}`,
  )
}

export function getCrowdStyles(theme: keyof typeof THEMES): string {
  const { background, dotOpacity, foreground, kinds } = THEMES[theme]

  return [
    `path{fill:none;stroke-linecap:round}`,
    `.dots{opacity:${dotOpacity}}`,
    `.halo{fill:${background}}`,
    `.ring{fill:none;stroke:${foreground}}`,
    ...Object.entries(kinds).map(([kind, color]) => `.${kind}{stroke:${color}}`),
  ].join('')
}

function createHighlight({ contributor, x, y }: CrowdDot, { height }: BloomSize): string {
  const unit = height / 132
  const kind = getTopKind(contributor.days)

  return [
    `<circle class="halo" cx="${x}" cy="${y}" r="${round(9 * unit)}"/>`,
    `<path class="${kind}" stroke-width="${round(10 * unit)}" d="M${x} ${y}h0"/>`,
    `<circle class="ring" cx="${x}" cy="${y}" r="${round(8 * unit)}" stroke-width="${round(1.75 * unit)}"/>`,
  ].join('')
}

function toDataUri({ height, width }: BloomSize, content: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${-width / 2} ${-height / 2} ${width} ${height}">${content}</svg>`
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}

interface CrowdDot {
  contributor: ContributorStats
  x: number
  y: number
}

interface CrowdTheme {
  background: string
  dotOpacity: number
  foreground: string
  kinds: Record<ContributionKind, string>
}
