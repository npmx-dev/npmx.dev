import * as v from 'valibot'
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas'
import { hash } from 'ohash'
import { createError, getRouterParam, getQuery, setHeader } from 'h3'
import { PackageRouteParamsSchema } from '#shared/schemas/package'
import { CACHE_MAX_AGE_ONE_HOUR, ERROR_NPM_FETCH_FAILED } from '#shared/utils/constants'
import { fetchNpmPackage } from '#server/utils/npm'
import { assertValidPackageName, normalizeLicense } from '#shared/utils/npm'
import { fetchPackageWithTypesAndFiles } from '#server/utils/file-tree'
import { handleApiError } from '#server/utils/error-handler'
import { isExcludedByLastKnownAffectedRange } from '#server/utils/osv'
import type { OsvQueryResponse } from '#shared/types/dependency-analysis'

const NPM_DOWNLOADS_API = 'https://api.npmjs.org/downloads/point'
const OSV_QUERY_API = 'https://api.osv.dev/v1/query'
// an abort signal, unlike a connect timeout, also bounds reading the body
const OSV_FETCH_TIMEOUT_MS = 10_000
// bounds the work a single badge request can trigger; beyond this the count is reported as unknown
const OSV_MAX_PAGES = 5
const BUNDLEPHOBIA_API = 'https://bundlephobia.com/api/size'

const SafeStringSchema = v.pipe(v.string(), v.regex(/^[^<>"&]*$/, 'Invalid characters'))
const SafeColorSchema = v.pipe(
  v.string(),
  v.transform(value => (value.startsWith('#') ? value : `#${value}`)),
  v.hexColor(),
)

const QUERY_SCHEMA = v.object({
  name: v.optional(v.string()),
  label: v.optional(SafeStringSchema),
  value: v.optional(SafeStringSchema),
  color: v.optional(SafeColorSchema),
  labelColor: v.optional(SafeColorSchema),
})

const COLORS = {
  blue: '#3b82f6',
  green: '#22c55e',
  purple: '#a855f7',
  orange: '#f97316',
  red: '#ef4444',
  cyan: '#06b6d4',
  slate: '#64748b',
  yellow: '#eab308',
  black: '#0a0a0a',
  white: '#ffffff',
}

const BADGE_PADDING_X = 8
const MIN_BADGE_TEXT_WIDTH = 40
const FALLBACK_VALUE_EXTRA_PADDING_X = 8
const SHIELDS_LABEL_PADDING_X = 5
const COMPACT_BADGE_PADDING_X = 5

const BADGE_FONT_SHORTHAND = 'normal normal 400 11px Geist, system-ui, -apple-system, sans-serif'
const SHIELDS_FONT_SHORTHAND = 'normal normal 400 11px Verdana, Geneva, DejaVu Sans, sans-serif'

let cachedCanvasContext: SKRSContext2D | null | undefined

const CHAR_WIDTHS: Record<'default' | 'shieldsio', Record<string, number>> = {
  /**
   * Manually measured widths for font locally via:
   *
   * ```ts
   *  // Geist font widths
   *  const ctx = createCanvas(1, 1).getContext('2d')
   *  const chars = ' !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
   *  ctx.font = BADGE_FONT_SHORTHAND
   *  const entries = [...chars].map(ch => `'${ch === "'" ? "\\'" : ch === '\\' ? '\\\\' : ch}': ${Math.ceil(ctx.measureText(ch).width)}`)
   *  console.log('default: {\n  ' + entries.join(', ') + '\n}')
   *
   *  // Verdana font widths
   *  ctx.font = SHIELDS_FONT_SHORTHAND
   *  const entries = [...chars].map(ch => `'${ch === "'" ? "\\'" : ch === '\\' ? '\\\\' : ch}': ${Math.ceil(ctx.measureText(ch).width)}`)
   *  console.log('shieldsio: {\n  ' + entries.join(', ') + '\n}')
   * ```
   */
  default: {
    ' ': 3,
    '!': 3,
    '"': 4,
    '#': 6,
    '$': 6,
    '%': 10,
    '&': 7,
    "'": 3,
    '(': 4,
    ')': 4,
    '*': 5,
    '+': 6,
    ',': 3,
    '-': 5,
    '.': 3,
    '/': 4,
    ':': 4,
    ';': 4,
    '<': 7,
    '=': 6,
    '>': 7,
    '?': 5,
    '@': 10,
    '[': 4,
    '\\': 4,
    ']': 4,
    '^': 6,
    '_': 4,
    '`': 6,
    '{': 4,
    '|': 4,
    '}': 4,
    '~': 6,
    '0': 7,
    '1': 4,
    '2': 6,
    '3': 6,
    '4': 7,
    '5': 6,
    '6': 7,
    '7': 6,
    '8': 7,
    '9': 7,
    'A': 7,
    'B': 7,
    'C': 7,
    'D': 8,
    'E': 7,
    'F': 6,
    'G': 7,
    'H': 8,
    'I': 3,
    'J': 5,
    'K': 7,
    'L': 6,
    'M': 9,
    'N': 8,
    'O': 8,
    'P': 7,
    'Q': 8,
    'R': 7,
    'S': 6,
    'T': 6,
    'U': 8,
    'V': 7,
    'W': 10,
    'X': 7,
    'Y': 7,
    'Z': 6,
    'a': 6,
    'b': 6,
    'c': 5,
    'd': 6,
    'e': 6,
    'f': 4,
    'g': 6,
    'h': 6,
    'i': 3,
    'j': 3,
    'k': 6,
    'l': 3,
    'm': 9,
    'n': 6,
    'o': 6,
    'p': 6,
    'q': 6,
    'r': 4,
    's': 5,
    't': 4,
    'u': 6,
    'v': 6,
    'w': 9,
    'x': 6,
    'y': 6,
    'z': 5,
  },
  shieldsio: {
    ' ': 4,
    '!': 5,
    '"': 6,
    '#': 9,
    '$': 7,
    '%': 12,
    '&': 8,
    "'": 3,
    '(': 5,
    ')': 5,
    '*': 7,
    '+': 9,
    ',': 4,
    '-': 5,
    '.': 4,
    '/': 5,
    ':': 5,
    ';': 5,
    '<': 9,
    '=': 9,
    '>': 9,
    '?': 6,
    '@': 11,
    '[': 5,
    '\\': 5,
    ']': 5,
    '^': 9,
    '_': 7,
    '`': 7,
    '{': 7,
    '|': 5,
    '}': 7,
    '~': 9,
    '0': 7,
    '1': 7,
    '2': 7,
    '3': 7,
    '4': 7,
    '5': 7,
    '6': 7,
    '7': 7,
    '8': 7,
    '9': 7,
    'A': 8,
    'B': 8,
    'C': 8,
    'D': 9,
    'E': 7,
    'F': 7,
    'G': 9,
    'H': 9,
    'I': 5,
    'J': 5,
    'K': 8,
    'L': 7,
    'M': 10,
    'N': 9,
    'O': 9,
    'P': 7,
    'Q': 9,
    'R': 8,
    'S': 8,
    'T': 7,
    'U': 9,
    'V': 8,
    'W': 11,
    'X': 8,
    'Y': 7,
    'Z': 8,
    'a': 7,
    'b': 7,
    'c': 6,
    'd': 7,
    'e': 7,
    'f': 4,
    'g': 7,
    'h': 7,
    'i': 4,
    'j': 4,
    'k': 7,
    'l': 4,
    'm': 11,
    'n': 7,
    'o': 7,
    'p': 7,
    'q': 7,
    'r': 5,
    's': 6,
    't': 5,
    'u': 7,
    'v': 7,
    'w': 9,
    'x': 7,
    'y': 7,
    'z': 6,
  },
}
// Fallback advance width for any character not in the lookup table above, e.g. emojis, CJK, etc.
const CHAR_WIDTH_FALLBACK: Record<'default' | 'shieldsio', number> = {
  default: 12,
  shieldsio: 8,
}

function estimateTextWidth(text: string, font: 'default' | 'shieldsio'): number {
  const table = CHAR_WIDTHS[font]
  const fallback = CHAR_WIDTH_FALLBACK[font]
  let total = 0

  for (const ch of text) {
    total += table[ch] ?? fallback
  }

  return Math.max(1, Math.round(total))
}

function getCanvasContext(): SKRSContext2D | null {
  if (cachedCanvasContext !== undefined) {
    return cachedCanvasContext
  }

  try {
    cachedCanvasContext = createCanvas(1, 1).getContext('2d')
  } catch {
    cachedCanvasContext = null
  }

  return cachedCanvasContext
}

function measureTextWidth(text: string, font: string): number | null {
  const context = getCanvasContext()

  if (context) {
    context.font = font

    const measuredWidth = context.measureText(text).width

    if (Number.isFinite(measuredWidth) && measuredWidth > 0) {
      return Math.ceil(measuredWidth)
    }
  }

  return null
}

function measureDefaultTextWidth(text: string, fallbackExtraPadding = 0): number {
  const measuredWidth = measureTextWidth(text, BADGE_FONT_SHORTHAND)

  if (measuredWidth !== null) {
    return Math.max(MIN_BADGE_TEXT_WIDTH, measuredWidth + BADGE_PADDING_X * 2)
  }

  return Math.max(
    MIN_BADGE_TEXT_WIDTH,
    estimateTextWidth(text, 'default') + BADGE_PADDING_X * 2 + fallbackExtraPadding,
  )
}

function measureCompactTextWidth(text: string): number {
  const measuredWidth = measureTextWidth(text, BADGE_FONT_SHORTHAND)

  if (measuredWidth !== null) {
    return measuredWidth + COMPACT_BADGE_PADDING_X * 2
  }

  return estimateTextWidth(text, 'default') + COMPACT_BADGE_PADDING_X * 2
}

function escapeXML(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function getContrastTextColor(bgHex: string): string {
  let clean = bgHex.replace('#', '')
  if (clean.length === 3)
    clean = clean[0]! + clean[0]! + clean[1]! + clean[1]! + clean[2]! + clean[2]!
  if (!/^[0-9a-f]{6}$/i.test(clean)) return '#ffffff'
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
  // threshold where contrast ratio with white equals contrast ratio with black
  return luminance > 0.179 ? '#000000' : '#ffffff'
}

function measureShieldsTextLength(text: string): number {
  const measuredWidth = measureTextWidth(text, SHIELDS_FONT_SHORTHAND)

  if (measuredWidth !== null) {
    return Math.max(1, measuredWidth)
  }

  return estimateTextWidth(text, 'shieldsio')
}

interface BadgeRenderParams {
  finalColor: string
  finalLabel: string
  finalLabelColor: string
  finalValue: string
  labelTextColor: string
  valueTextColor: string
}

function renderGeistBadgeSvg(
  params: BadgeRenderParams & { leftWidth: number; rightWidth: number },
): string {
  const {
    finalColor,
    finalLabel,
    finalLabelColor,
    finalValue,
    labelTextColor,
    valueTextColor,
    leftWidth,
    rightWidth,
  } = params
  const totalWidth = leftWidth + rightWidth
  const height = 20
  const escapedLabel = escapeXML(finalLabel)
  const escapedValue = escapeXML(finalValue)

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${height}" role="img" aria-label="${escapedLabel}: ${escapedValue}">
  <clipPath id="r">
    <rect width="${totalWidth}" height="${height}" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${leftWidth}" height="${height}" fill="${finalLabelColor}"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="${height}" fill="${finalColor}"/>
  </g>
  <g text-anchor="middle" font-family="Geist, system-ui, -apple-system, sans-serif" font-size="11">
    <text x="${leftWidth / 2}" y="14" fill="${labelTextColor}">${escapedLabel}</text>
    <text x="${leftWidth + rightWidth / 2}" y="14" fill="${valueTextColor}">${escapedValue}</text>
  </g>
</svg>
  `.trim()
}

function renderDefaultBadgeSvg(params: BadgeRenderParams): string {
  const leftWidth =
    params.finalLabel.trim().length === 0 ? 0 : measureDefaultTextWidth(params.finalLabel)
  const rightWidth = measureDefaultTextWidth(params.finalValue, FALLBACK_VALUE_EXTRA_PADDING_X)
  return renderGeistBadgeSvg({ ...params, leftWidth, rightWidth })
}

function renderCompactBadgeSvg(params: BadgeRenderParams): string {
  const leftWidth =
    params.finalLabel.trim().length === 0 ? 0 : measureCompactTextWidth(params.finalLabel)
  const rightWidth = measureCompactTextWidth(params.finalValue)
  return renderGeistBadgeSvg({ ...params, leftWidth, rightWidth })
}

function renderShieldsBadgeSvg(params: BadgeRenderParams): string {
  const { finalColor, finalLabel, finalLabelColor, finalValue, labelTextColor, valueTextColor } =
    params
  const hasLabel = finalLabel.trim().length > 0

  const leftTextLength = hasLabel ? measureShieldsTextLength(finalLabel) : 0
  const rightTextLength = measureShieldsTextLength(finalValue)
  const leftWidth = hasLabel ? leftTextLength + SHIELDS_LABEL_PADDING_X * 2 : 0
  const rightWidth = rightTextLength + SHIELDS_LABEL_PADDING_X * 2
  const totalWidth = leftWidth + rightWidth
  const height = 20
  const escapedLabel = escapeXML(finalLabel)
  const escapedValue = escapeXML(finalValue)
  const title = `${escapedLabel}: ${escapedValue}`

  const leftCenter = Math.round((leftWidth / 2) * 10)
  const rightCenter = Math.round((leftWidth + rightWidth / 2) * 10)
  const leftTextLengthAttr = leftTextLength * 10
  const rightTextLengthAttr = rightTextLength * 10

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${height}" role="img" aria-label="${title}">
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${totalWidth}" height="${height}" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${leftWidth}" height="${height}" fill="${finalLabelColor}"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="${height}" fill="${finalColor}"/>
    <rect width="${totalWidth}" height="${height}" fill="url(#s)"/>
  </g>
  <g text-anchor="middle" font-family="Verdana, Geneva, DejaVu Sans, sans-serif" text-rendering="geometricPrecision" font-size="110">
    <text aria-hidden="true" x="${leftCenter}" y="150" fill="#010101" fill-opacity=".3" transform="scale(.1)" textLength="${leftTextLengthAttr}">${escapedLabel}</text>
    <text x="${leftCenter}" y="140" transform="scale(.1)" fill="${labelTextColor}" textLength="${leftTextLengthAttr}">${escapedLabel}</text>
    <text aria-hidden="true" x="${rightCenter}" y="150" fill="#010101" fill-opacity=".3" transform="scale(.1)" textLength="${rightTextLengthAttr}">${escapedValue}</text>
    <text x="${rightCenter}" y="140" transform="scale(.1)" fill="${valueTextColor}" textLength="${rightTextLengthAttr}">${escapedValue}</text>
  </g>
</svg>
  `.trim()
}

function formatBytes(bytes: number): string {
  if (!+bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  const value = parseFloat((bytes / Math.pow(k, i)).toFixed(2))
  return `${value} ${sizes[i]}`
}

function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', compactDisplay: 'short' }).format(
    num,
  )
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function getLatestVersion(pkgData: globalThis.Packument): string | undefined {
  return pkgData['dist-tags']?.latest
}

async function fetchDownloads(
  packageName: string,
  period: 'last-day' | 'last-week' | 'last-month' | 'last-year',
): Promise<number> {
  try {
    const response = await fetch(`${NPM_DOWNLOADS_API}/${period}/${packageName}`)
    const data = await response.json()
    return data.downloads ?? 0
  } catch {
    return 0
  }
}

/**
 * Returns `null` (not 0) when the OSV query fails or is incomplete, so the badge
 * can distinguish "no known vulnerabilities" from "could not check".
 */
async function fetchVulnerabilities(packageName: string, version: string): Promise<number | null> {
  let count = 0
  let pageToken: string | undefined
  try {
    for (let page = 0; page < OSV_MAX_PAGES; page++) {
      const response = await fetch(OSV_QUERY_API, {
        method: 'POST',
        signal: AbortSignal.timeout(OSV_FETCH_TIMEOUT_MS),
        body: JSON.stringify({
          version,
          package: { name: packageName, ecosystem: 'npm' },
          ...(pageToken ? { page_token: pageToken } : {}),
        }),
      })
      // an error body (e.g. a 429) has no `vulns` and would otherwise read as a clean zero
      if (!response.ok) return null
      const data: OsvQueryResponse = await response.json()
      count +=
        data.vulns?.filter(vuln => !isExcludedByLastKnownAffectedRange(vuln, packageName, version))
          .length ?? 0
      pageToken = data.next_page_token
      if (!pageToken) return count
    }
    // a partial count would be shown (and cached) as the real one
    return null
  } catch {
    return null
  }
}

async function fetchInstallSize(packageName: string, version: string): Promise<number | null> {
  try {
    const response = await fetch(`${BUNDLEPHOBIA_API}?package=${packageName}@${version}`)
    const data = await response.json()
    return data.size ?? null
  } catch {
    return null
  }
}

const badgeStrategies = {
  'name': async (pkgData: globalThis.Packument) => {
    return { label: 'npm', value: pkgData.name, color: COLORS.slate }
  },

  'version': async (pkgData: globalThis.Packument, requestedVersion?: string) => {
    const version = requestedVersion ?? getLatestVersion(pkgData) ?? 'unknown'
    return {
      label: 'version',
      value: version === 'unknown' ? version : `v${version}`,
      color: COLORS.blue,
    }
  },

  'license': async (pkgData: globalThis.Packument) => {
    const latest = getLatestVersion(pkgData)
    const versionData = latest ? pkgData.versions?.[latest] : undefined
    const value = normalizeLicense(versionData?.license) ?? 'unknown'
    return { label: 'license', value, color: COLORS.green }
  },

  'size': async (pkgData: globalThis.Packument) => {
    const latest = getLatestVersion(pkgData)
    const versionData = latest ? pkgData.versions?.[latest] : undefined
    let bytes = versionData?.dist?.unpackedSize ?? 0
    if (latest) {
      const installSize = await fetchInstallSize(pkgData.name, latest)
      if (installSize !== null) bytes = installSize
    }
    return { label: 'install size', value: formatBytes(bytes), color: COLORS.purple }
  },

  'downloads': async (pkgData: globalThis.Packument) => {
    const count = await fetchDownloads(pkgData.name, 'last-month')
    return { label: 'downloads/mo', value: formatNumber(count), color: COLORS.orange }
  },

  'downloads-day': async (pkgData: globalThis.Packument) => {
    const count = await fetchDownloads(pkgData.name, 'last-day')
    return { label: 'downloads/day', value: formatNumber(count), color: COLORS.orange }
  },

  'downloads-week': async (pkgData: globalThis.Packument) => {
    const count = await fetchDownloads(pkgData.name, 'last-week')
    return { label: 'downloads/wk', value: formatNumber(count), color: COLORS.orange }
  },

  'downloads-month': async (pkgData: globalThis.Packument) => {
    const count = await fetchDownloads(pkgData.name, 'last-month')
    return { label: 'downloads/mo', value: formatNumber(count), color: COLORS.orange }
  },

  'downloads-year': async (pkgData: globalThis.Packument) => {
    const count = await fetchDownloads(pkgData.name, 'last-year')
    return { label: 'downloads/yr', value: formatNumber(count), color: COLORS.orange }
  },

  'vulnerabilities': async (pkgData: globalThis.Packument) => {
    const latest = getLatestVersion(pkgData)
    const count = latest ? await fetchVulnerabilities(pkgData.name, latest) : 0
    // Distinguish "could not check" from "no known vulnerabilities" - a failed
    // scan must not render the reassuring green zero badge
    if (count === null) {
      return { label: 'vulns', value: 'unknown', color: COLORS.slate }
    }
    const isSafe = count === 0
    const color = isSafe ? COLORS.green : COLORS.red
    return { label: 'vulns', value: String(count), color }
  },

  'dependencies': async (pkgData: globalThis.Packument) => {
    const latest = getLatestVersion(pkgData)
    const versionData = latest ? pkgData.versions?.[latest] : undefined
    const count = Object.keys(versionData?.dependencies ?? {}).length
    return { label: 'dependencies', value: String(count), color: COLORS.cyan }
  },

  'created': async (pkgData: globalThis.Packument) => {
    const dateStr = pkgData.time?.created ?? pkgData.time?.modified
    return { label: 'created', value: formatDate(dateStr), color: COLORS.slate }
  },

  'updated': async (pkgData: globalThis.Packument) => {
    const dateStr = pkgData.time?.modified ?? pkgData.time?.created ?? new Date().toISOString()
    return { label: 'updated', value: formatDate(dateStr), color: COLORS.slate }
  },

  'engines': async (pkgData: globalThis.Packument) => {
    const latest = getLatestVersion(pkgData)
    const nodeVersion = (latest && pkgData.versions?.[latest]?.engines?.node) ?? '*'
    return { label: 'node', value: nodeVersion, color: COLORS.yellow }
  },

  'types': async (pkgData: globalThis.Packument, requestedVersion?: string) => {
    const targetVersion = requestedVersion ?? getLatestVersion(pkgData)
    const versionData = targetVersion ? pkgData.versions?.[targetVersion] : undefined

    if (versionData && hasBuiltInTypes(versionData)) {
      return { label: 'types', value: 'included', color: COLORS.blue }
    }

    const { pkg, typesPackage, files } = await fetchPackageWithTypesAndFiles(
      pkgData.name,
      targetVersion,
    )

    const typesStatus = detectTypesStatus(pkg, typesPackage, files)

    let value: string
    let color: string

    switch (typesStatus.kind) {
      case 'included':
        value = 'included'
        color = COLORS.blue
        break

      case '@types':
        value = '@types'
        color = COLORS.purple
        if (typesStatus.deprecated) {
          value += ' (deprecated)'
          color = COLORS.red
        }
        break

      case 'none':
      default:
        value = 'missing'
        color = COLORS.slate
        break
    }

    return { label: 'types', value, color }
  },

  'maintainers': async (pkgData: globalThis.Packument) => {
    const count = pkgData.maintainers?.length ?? 0
    return { label: 'maintainers', value: String(count), color: COLORS.cyan }
  },

  'deprecated': async (pkgData: globalThis.Packument) => {
    const latest = getLatestVersion(pkgData)
    const isDeprecated = !!(latest && pkgData.versions?.[latest]?.deprecated)
    return {
      label: 'status',
      value: isDeprecated ? 'deprecated' : 'active',
      color: isDeprecated ? COLORS.red : COLORS.green,
    }
  },

  'likes': async (pkgData: globalThis.Packument) => {
    const likesUtil = new PackageLikesUtils()
    const { totalLikes } = await likesUtil.getLikes(pkgData.name)

    return { label: 'likes', value: String(totalLikes ?? 0), color: COLORS.red }
  },
}

const BadgeTypeSchema = v.picklist(Object.keys(badgeStrategies) as [string, ...string[]])
const BadgeStyleSchema = v.picklist(['default', 'shieldsio', 'compact'])

const BADGE_RENDERERS = {
  default: renderDefaultBadgeSvg,
  shieldsio: renderShieldsBadgeSvg,
  compact: renderCompactBadgeSvg,
} as const

const COMPACT_LABEL_MAP: Record<string, string> = {
  'install size': 'size',
  'downloads/day': 'dl/day',
  'downloads/wk': 'dl/wk',
  'downloads/mo': 'dl/mo',
  'downloads/yr': 'dl/yr',
  'dependencies': 'deps',
  'maintainers': 'maint',
}

export default defineCachedEventHandler(
  async event => {
    const query = getQuery(event)
    const typeParam = getRouterParam(event, 'type')
    const pkgParamSegments = getRouterParam(event, 'pkg')?.split('/') ?? []

    if (pkgParamSegments.length === 0) {
      // TODO: throwing 404 rather than 400 as it's cacheable
      throw createError({ statusCode: 404, message: 'Package name is required.' })
    }

    const { rawPackageName, rawVersion } = parsePackageParams(pkgParamSegments)

    try {
      const { packageName, version: requestedVersion } = v.parse(PackageRouteParamsSchema, {
        packageName: rawPackageName,
        version: rawVersion,
      })

      const queryParams = v.safeParse(QUERY_SCHEMA, query)
      const userColor = queryParams.success ? queryParams.output.color : undefined
      const labelColor = queryParams.success ? queryParams.output.labelColor : undefined
      const showName = queryParams.success && queryParams.output.name === 'true'
      const userLabel = queryParams.success ? queryParams.output.label : undefined
      const userValue = queryParams.success ? queryParams.output.value : undefined
      const badgeStyleResult = v.safeParse(BadgeStyleSchema, query.style)
      const badgeStyle = badgeStyleResult.success ? badgeStyleResult.output : 'default'

      const badgeTypeResult = v.safeParse(BadgeTypeSchema, typeParam)
      const strategyKey = badgeTypeResult.success ? badgeTypeResult.output : 'version'
      const strategy = badgeStrategies[strategyKey as keyof typeof badgeStrategies]

      assertValidPackageName(packageName)

      const pkgData = await fetchNpmPackage(packageName)
      const strategyResult = await strategy(pkgData, requestedVersion)

      const strategyLabel =
        badgeStyle === 'compact'
          ? (COMPACT_LABEL_MAP[strategyResult.label] ?? strategyResult.label)
          : strategyResult.label
      const finalLabel = userLabel ? userLabel : showName ? packageName : strategyLabel
      const finalValue = userValue ? userValue : strategyResult.value

      const rawColor = userColor ?? strategyResult.color
      const finalColor = rawColor?.startsWith('#') ? rawColor : `#${rawColor}`

      const defaultLabelColor = badgeStyle === 'shieldsio' ? '#555' : '#0a0a0a'
      const rawLabelColor = labelColor ?? defaultLabelColor
      const finalLabelColor = rawLabelColor.startsWith('#') ? rawLabelColor : `#${rawLabelColor}`

      const labelTextColor = getContrastTextColor(finalLabelColor)
      const valueTextColor = getContrastTextColor(finalColor)

      const renderFn = BADGE_RENDERERS[badgeStyle]
      const svg = renderFn({
        finalColor,
        finalLabel,
        finalLabelColor,
        finalValue,
        labelTextColor,
        valueTextColor,
      })

      setHeader(event, 'Content-Type', 'image/svg+xml')
      setHeader(
        event,
        'Cache-Control',
        `public, max-age=${CACHE_MAX_AGE_ONE_HOUR}, s-maxage=${CACHE_MAX_AGE_ONE_HOUR}`,
      )

      return svg
    } catch (error: unknown) {
      handleApiError(error, {
        statusCode: 502,
        message: ERROR_NPM_FETCH_FAILED,
      })
    }
  },
  {
    maxAge: CACHE_MAX_AGE_ONE_HOUR,
    swr: true,
    getKey: event => {
      const type = getRouterParam(event, 'type') ?? 'version'
      const pkg = getRouterParam(event, 'pkg') ?? ''
      const query = getQuery(event)
      return `badge:${type}:${pkg}:${hash(query)}`
    },
  },
)
