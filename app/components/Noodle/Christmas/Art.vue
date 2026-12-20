<script setup lang="ts">
import { PRESENT_SLOTS, SANTA_SACK, SCENE_HEIGHT, SCENE_WIDTH } from './scene'

const { activePresent = null } = defineProps<{
  activePresent?: number | null
}>()

type Point = [x: number, y: number]

interface Tier {
  base: number
  half: number
  tip: number
}

interface Light {
  angle: number
  color: string
  colorIndex: number
  cx: number
  cy: number
  isBroken?: boolean
  kind: 'bulb' | 'fairy'
  on: number
  size: number
  x: number
  y: number
}

interface StringSpec {
  anchors: Point[]
  perSegment: number
  sag: number
  size: number
}

interface Kid {
  coat: string
  hat: string
  isFlipped?: boolean
  key: string
  lean?: number
  motion?: 'sled'
  mouth?: 'oh' | 'open' | 'smile'
  pose: keyof typeof ARMS
  scale?: number
  scarf: string
  skin: string
  wearsPot?: boolean
  x: number
  y: number
}

interface Throw {
  apex: number
  delay: number
  dx: number
  dy: number
  isLong?: boolean
  x: number
  y: number
}

const CASING = { x0: 60, y0: 40, x1: 660, y1: 480, size: 24 }
const GLASS = { x: 96, y: 76, width: 528, height: 368 }
const TRANSOM_Y = 150
const TRANSOM_SIZE = 12
const MUNTINS = [266, 444]
const MUNTIN_SIZE = 10

const LOGO_LETTERS = [
  'm0.93476 97.205h24.081v23.693h-24.081z',
  'm176.66 17.97h14.954l0.3884 18.449q4.0783-10.293 12.817-15.536 8.9334-5.2435 20.003-5.2435 17.09 0 26.412 11.07 9.3218 10.875 9.3218 27.965v66.223h-16.313v-61.562q0-29.325-22.916-29.325-12.429 0-20.391 7.7681-7.9623 7.7681-7.9623 21.557v61.562h-16.313z',
  'm386.95 17.97h14.954l0.38842 15.148q2.7188-8.3507 7.9624-12.817 5.2435-4.6609 12.429-4.6609 15.925 0 19.42 20.197 2.5246-9.516 8.3507-14.759 5.8261-5.4377 13.788-5.4377 12.429 0 18.061 8.7392 5.6319 8.545 5.6319 28.159v68.36h-16.313v-66.029q0-13.4-2.9131-19.032-2.913-5.8261-9.1276-5.8261-6.4087 0-10.293 6.4087-3.6899 6.2145-3.6899 18.838v65.641h-16.313v-66.029q0-13.206-2.913-19.032-2.7188-5.8261-9.1276-5.8261t-10.293 6.4087q-3.6899 6.2145-3.6899 18.838v65.641h-16.313z',
  'm279.21 17.97h15.148l0.19415 16.507q4.6609-9.1276 12.817-13.983 8.3508-4.8551 18.838-4.8551 14.759 0 24.664 7.3797 9.9044 7.1855 14.759 19.42t4.8551 26.994q0 14.759-4.8551 26.994t-14.759 19.615q-9.9044 7.1855-24.664 7.1855-10.099 0-18.449-4.2725-8.1565-4.2725-12.235-11.652v42.725h-16.313zm45.444 89.722q13.4 0 20.974-10.099 7.7682-10.099 7.7682-28.159 0-18.061-7.7682-28.159-7.5739-10.099-20.974-10.099-13.594 0-21.362 9.9044-7.7682 9.7102-7.7682 28.354 0 18.644 7.5739 28.548 7.7682 9.7102 21.557 9.7102z',
  'm543.04 68.074-35.928-50.104h19.032l26.994 38.841 26.412-38.841h19.42l-35.733 50.493 37.481 52.435h-19.032l-28.548-41.56-28.548 41.56h-19.42z',
]
const LOGO_SLASH =
  'm103.12-9.2307-3.6211 10.246-46.309 131-3.6211 10.246h15.537l3.6211-10.246 11.717-33.148 38.211-108.1z'
const LOGO_TRANSFORM = 'translate(179.4 260.6) scale(0.6)'

const LETTER_CAPS: [number, number, number][] = [
  [-2, 111.8, 29],
  [99, 5.4, 23],
  [173, 32.6, 21],
  [200, 30.2, 52],
  [276, 32.6, 21],
  [302, 30.4, 54],
  [384, 32.6, 21],
  [405, 30.4, 40],
  [451, 30.4, 38],
  [504, 32.6, 25],
  [577, 32.6, 25],
]

const BULB_COLORS = ['#ff5f57', '#ffc94d', '#6fdc8c', '#6cb8ff', '#ff8fd0']
const FAIRY_COLOR = '#fff2c6'
const TINT_CYCLE = 20
const BROKEN_BULB = 7

const SPARKLE_PATH = 'M0-1C.1-.25.25-.1 1 0 .25.1.1.25 0 1-.1.25-.25.1-1 0-.25-.1-.1-.25 0-1Z'

const ARMS = {
  throw: {
    path: 'M3.2-12.4L6-16.2M-3.2-12.4L-6.4-10.4',
    hands: [
      [6, -16.6],
      [-6.6, -10.2],
    ],
  },
  pull: {
    path: 'M3.2-12.4L5.6-9M-3.2-12.4L-7-9.4',
    hands: [
      [5.8, -8.8],
      [-7.2, -9.2],
    ],
  },
} satisfies Record<string, { hands: Point[]; path: string }>

const KIDS: Kid[] = [
  {
    key: 'puller',
    x: 236,
    y: 394,
    scale: 1.2,
    isFlipped: true,
    lean: -12,
    pose: 'pull',
    skin: '#5c3a24',
    coat: '#b06ad9',
    hat: '#ff8fd0',
    scarf: '#ffc94d',
    mouth: 'oh',
    motion: 'sled',
  },
  {
    key: 'thrower',
    x: 448,
    y: 400,
    scale: 1.3,
    pose: 'throw',
    skin: '#e0ac85',
    coat: '#f4c34f',
    hat: '#d8312f',
    scarf: '#3a9b8f',
    mouth: 'open',
  },
  {
    key: 'defender',
    x: 530,
    y: 396,
    scale: 1.3,
    isFlipped: true,
    pose: 'throw',
    skin: '#f6d5b8',
    coat: '#7fc8a9',
    hat: '#7fc8a9',
    scarf: '#ff8fd0',
    mouth: 'open',
    wearsPot: true,
  },
]

const THROWS: Throw[] = [
  { x: 455.8, y: 378.4, dx: 70.2, dy: -4.4, apex: -16, delay: 0 },
  { x: 522.2, y: 374.4, dx: -70.2, dy: 2.6, apex: -16, delay: 3.06 },
  { x: 455.8, y: 378.4, dx: 70.2, dy: -4.4, apex: -14, delay: 6.46 },
  { x: 522.2, y: 374.4, dx: -70.2, dy: 2.6, apex: -18, delay: 9.52 },
  { x: 455.8, y: 378.4, dx: 118.2, dy: -81.8, apex: -100, delay: 13.26, isLong: true },
]

const STARS: { dots: Point[]; sparkles: [number, number, number][] }[] = [
  {
    sparkles: [
      [130, 96, 4],
      [300, 92, 4.5],
      [492, 90, 3.5],
      [214, 200, 3],
    ],
    dots: [
      [112, 130],
      [190, 84],
      [236, 118],
      [352, 120],
      [410, 86],
      [604, 92],
      [430, 196],
    ],
  },
  {
    sparkles: [
      [208, 128, 3],
      [395, 118, 3],
      [600, 134, 3],
      [524, 206, 3],
    ],
    dots: [
      [150, 112],
      [264, 86],
      [322, 132],
      [372, 92],
      [470, 124],
      [560, 188],
      [180, 226],
    ],
  },
]

const GLITTER: Point[] = [
  [214, 350],
  [304, 418],
  [482, 420],
  [150, 432],
  [392, 430],
]

const MOUNTAINS = createMountains(
  [
    [96, 278],
    [150, 258],
    [200, 272],
    [256, 242],
    [316, 270],
    [372, 252],
    [430, 274],
    [486, 246],
    [540, 266],
    [596, 252],
    [624, 262],
  ],
  320,
)

const FOREST_BACK = createForestRow(5, 304, 16, 28, 9)
const FOREST_FRONT = createForestRow(9, 318, 22, 36, 11)

const CENTER_TREE = createSnowyTree(360, [
  { tip: 176, base: 212, half: 28 },
  { tip: 192, base: 246, half: 44 },
  { tip: 212, base: 282, half: 60 },
  { tip: 236, base: 316, half: 78 },
  { tip: 262, base: 344, half: 96 },
])

const GROVE = [
  createSnowyTree(268, [
    { tip: 222, base: 256, half: 22 },
    { tip: 240, base: 286, half: 32 },
    { tip: 262, base: 312, half: 42 },
  ]),
  createSnowyTree(466, [
    { tip: 218, base: 252, half: 22 },
    { tip: 236, base: 284, half: 34 },
    { tip: 258, base: 312, half: 44 },
  ]),
  createSnowyTree(612, [
    { tip: 226, base: 262, half: 20 },
    { tip: 244, base: 296, half: 30 },
    { tip: 266, base: 318, half: 38 },
  ]),
  createSnowyTree(530, [
    { tip: 258, base: 286, half: 16 },
    { tip: 272, base: 308, half: 24 },
  ]),
  createSnowyTree(110, [
    { tip: 288, base: 308, half: 9 },
    { tip: 298, base: 326, half: 13 },
  ]),
  createSnowyTree(172, [
    { tip: 292, base: 312, half: 9 },
    { tip: 302, base: 330, half: 13 },
  ]),
]

const NEAR_TREE = createSnowyTree(
  84,
  [
    { tip: 180, base: 230, half: 30 },
    { tip: 204, base: 270, half: 44 },
    { tip: 236, base: 320, half: 58 },
    { tip: 272, base: 372, half: 72 },
    { tip: 312, base: 436, half: 86 },
  ],
  0.2,
)

const ORNAMENTS: { color: string; r: number; x: number; y: number }[] = [
  { x: 351, y: 203, r: 3.2, color: '#e0483e' },
  { x: 369, y: 207, r: 2.8, color: '#f4c34f' },
  { x: 340, y: 234, r: 3.6, color: '#5aa6e8' },
  { x: 380, y: 230, r: 3.6, color: '#e0483e' },
  { x: 360, y: 221, r: 3, color: '#f4c34f' },
  { x: 328, y: 262, r: 4, color: '#f4c34f' },
  { x: 392, y: 260, r: 4, color: '#e0483e' },
  { x: 350, y: 254, r: 3.4, color: '#e0483e' },
  { x: 372, y: 256, r: 3.4, color: '#5aa6e8' },
]

const STAR_PATH = createStarPath(360, 172, 10, 4.2)

const GARLAND = createGarland()

const LOOSE_WIRE = 'M249 44Q252 64 258 62Q264 60 267 44'

const WALL_STRANDS = [
  createStrand([48, 126], [30, 200], [46, 300], [28, 420]),
  createStrand([672, 126], [690, 196], [676, 286], [692, 380]),
]

const STAND_LIGHTS = [553, 565, 577, 589, 601, 613].map((x, index) =>
  createLight(x, 294.4 + (index % 2) * 1.2, 'fairy', 0.55, index),
)

const TREE_STRINGS = createLightStrings([
  {
    anchors: [
      [340, 203],
      [380, 209],
    ],
    sag: 4,
    perSegment: 3,
    size: 0.65,
  },
  {
    anchors: [
      [328, 236],
      [396, 240],
    ],
    sag: 6,
    perSegment: 4,
    size: 0.65,
  },
  {
    anchors: [
      [316, 268],
      [406, 272],
    ],
    sag: 6,
    perSegment: 4,
    size: 0.65,
  },
])

const LETTER_STRING = createLightStrings([
  {
    anchors: [
      [201, 296],
      [262, 292],
      [330, 300],
      [398, 292],
      [472, 300],
      [548, 291],
    ],
    sag: 12,
    perSegment: 3,
    size: 1,
  },
])[0]!

const [
  GARLAND_LIGHTS = [],
  LEFT_WALL_LIGHTS = [],
  RIGHT_WALL_LIGHTS = [],
  SCHEDULED_STAND_LIGHTS = [],
  TREE_LIGHTS_1 = [],
  TREE_LIGHTS_2 = [],
  TREE_LIGHTS_3 = [],
  LETTER_LIGHTS = [],
] = scheduleLights([
  [...GARLAND.lights, createLight(258, 63, 'fairy', 1, 0)],
  WALL_STRANDS[0]!.lights,
  WALL_STRANDS[1]!.lights,
  STAND_LIGHTS,
  ...TREE_STRINGS.map(string => string.lights),
  LETTER_STRING.lights,
])
const BROKEN_LIGHT = LETTER_LIGHTS[BROKEN_BULB]
if (BROKEN_LIGHT) Object.assign(BROKEN_LIGHT, { angle: 40, isBroken: true })

const WALL_LAYER = createLightLayer([...LEFT_WALL_LIGHTS, ...RIGHT_WALL_LIGHTS])
const GARLAND_LAYER = createLightLayer(GARLAND_LIGHTS)
const STAND_LAYER = createLightLayer(SCHEDULED_STAND_LIGHTS)
const TREE_LAYER = createLightLayer([...TREE_LIGHTS_1, ...TREE_LIGHTS_2, ...TREE_LIGHTS_3])
const LETTER_LAYER = createLightLayer(LETTER_LIGHTS)

const ICICLES = `${createIcicles(3, GLASS.y, 3, 15)}${createIcicles(11, TRANSOM_Y + TRANSOM_SIZE, 2, 9)}`

const SNOW_PANES = [
  createSnowPane(GLASS.y, TRANSOM_Y, 1),
  createSnowPane(TRANSOM_Y + TRANSOM_SIZE, GLASS.y + GLASS.height, 2),
]

const DROP_SLOT = PRESENT_SLOTS.find(slot => slot.isDropped)
const DROP_STYLE = DROP_SLOT
  ? {
      '--drop-dx': `${f(SANTA_SACK.x - (DROP_SLOT.x + DROP_SLOT.width / 2))}px`,
      '--drop-dy': `${f(SANTA_SACK.y - (DROP_SLOT.y - DROP_SLOT.height / 2))}px`,
    }
  : {}
const SWING_STYLE = DROP_SLOT
  ? {
      transformOrigin: `${DROP_SLOT.x + DROP_SLOT.width / 2}px ${DROP_SLOT.y - DROP_SLOT.height - 32}px`,
    }
  : {}

const CASING_PIECES = createCasingPieces()
const SASH_PATH = `${createRectPath(84, 64, 552, 392)}${createRectPath(GLASS.x, GLASS.y, GLASS.width, GLASS.height)}`
const TRANSOM_HIGHLIGHT = `M${GLASS.x} ${TRANSOM_Y + 0.5}H${GLASS.x + GLASS.width}${MUNTINS.map(x => `M${x + 0.5} ${GLASS.y}V${TRANSOM_Y}`).join('')}`
const TRANSOM_SHADOW = `M${GLASS.x} ${TRANSOM_Y + TRANSOM_SIZE - 0.5}H${GLASS.x + GLASS.width}${MUNTINS.map(x => `M${x + MUNTIN_SIZE - 0.5} ${GLASS.y}V${TRANSOM_Y}`).join('')}`
const NAILS: Point[] = [
  [71, 52],
  [649, 52],
  [71, 468],
  [649, 468],
  [72, 262],
  [648, 258],
  [360, 51],
]
const GRAIN = createGrain()

const AWNING_STRIPES = Array.from({ length: 8 }, (_, index) => ({
  d: `M${546 + index * 9.5} ${index === 7 ? 285 : 284}h9.5v8q-4.75 3.6-9.5 0Z`,
  fill: index % 2 === 0 ? '#d63b35' : '#fbf6ee',
}))

const PLOP_PUFFS: [number, number, number][] = [
  [-9, -1, 1.4],
  [-4, -4, 1.8],
  [5, -3.6, 1.5],
  [10, -0.6, 1.2],
]

const TINY_PACKAGES = [
  { x: -16, y: -26, rotate: -40, box: '#6cb8ff', ribbon: '#fbf6ee' },
  { x: 3, y: -38, rotate: 25, box: '#ff8fd0', ribbon: '#fbf6ee' },
  { x: 18, y: -24, rotate: 60, box: '#6fdc8c', ribbon: '#d8312f' },
]

const FOOTPATH = 'M140 326C150 340 176 352 214 360S300 382 360 380S452 398 500 392S560 360 580 332'

const { env } = useAppConfig().buildInfo
const badgeLabel = env === 'release' ? 'alpha' : env

const uid = useId().replace(/[^\w-]/g, '')

function url(name: string) {
  return `url(#${uid}-${name})`
}

function lightStyle(light: Light) {
  return { '--on': `${light.on}s` }
}

function tintStyle(colorIndex: number) {
  return {
    '--c': BULB_COLORS[colorIndex],
    '--phase': `${-(colorIndex * TINT_CYCLE) / BULB_COLORS.length}s`,
  }
}

function getBulbTransform({ x, y, angle, size }: Light) {
  return `translate(${x} ${y}) rotate(${angle}) scale(${size})`
}

function createLightLayer(lights: Light[]) {
  for (const light of lights) {
    const drop = light.kind === 'bulb' ? 4.7 * light.size : 0
    const angle = (light.angle * Math.PI) / 180
    Object.assign(light, {
      cx: f(light.x - Math.sin(angle) * drop),
      cy: f(light.y + Math.cos(angle) * drop),
    })
  }

  const lit = lights.filter(light => !light.isBroken)

  return {
    all: lights,
    glows: [0, 1, 2].map(group => lit.filter((_, index) => index % 3 === group)),
    colors: BULB_COLORS.map((_, colorIndex) =>
      lit.filter(light => light.colorIndex === colorIndex),
    ),
    highlights: lights
      .map(light =>
        createEllipsePath(
          light.cx - 0.9 * light.size,
          light.cy - 1.2 * light.size,
          0.75 * light.size,
          1.25 * light.size,
        ),
      )
      .join(''),
  }
}

function throwStyle({ apex, delay, dx, dy }: Throw) {
  return { '--apex': `${apex}px`, '--delay': `${delay}s`, '--dx': `${dx}px`, '--dy': `${dy}px` }
}

function getKidTransform({ x, y, lean = 0, scale = 1 }: Kid) {
  return `translate(${x} ${y}) rotate(${lean}) scale(${scale})`
}

function createSnowyTree(cx: number, tiers: Tier[], snowDepth = 0.36) {
  return tiers.map(({ tip, base, half }, index) => {
    const height = base - tip
    const capRatio = index === 0 ? Math.max(0.5, snowDepth * 1.7) : snowDepth
    const capY = base - height * capRatio
    const capHalf = half * (1 - capRatio) * 0.94

    return {
      body: `M${cx} ${tip}L${cx + half} ${base}${createScallops(cx, base, half, 9)}Z`,
      shade: `M${cx} ${tip}L${cx + half} ${base}Q${f(cx + half * 0.75)} ${base + 9} ${f(cx + half * 0.5)} ${base}Q${f(cx + half * 0.25)} ${base + 9} ${cx} ${base}Z`,
      snow: [
        `M${f(cx - half * 0.97)} ${base - 1}`,
        `L${f(cx - capHalf)} ${f(capY)}`,
        `C${f(cx - capHalf * 0.6)} ${f(capY - 4)} ${f(cx - capHalf * 0.3)} ${f(capY + 5)} ${cx} ${f(capY + 1)}`,
        `C${f(cx + capHalf * 0.3)} ${f(capY - 4)} ${f(cx + capHalf * 0.6)} ${f(capY + 5)} ${f(cx + capHalf)} ${f(capY)}`,
        `L${f(cx + half * 0.97)} ${base - 1}`,
        createScallops(cx, base - 1, half * 0.97, 5),
        'Z',
      ].join(''),
    }
  })
}

function createScallops(cx: number, y: number, half: number, depth: number) {
  const count = Math.max(3, Math.round(half / 22))
  const width = (half * 2) / count
  let path = ''

  for (let index = 0; index < count; index++) {
    const start = cx + half - index * width
    path += `Q${f(start - width / 2)} ${f(y + depth)} ${f(start - width)} ${f(y)}`
  }

  return path
}

function createMountains(points: Point[], baseY: number) {
  const first = points[0]!
  const last = points.at(-1)!
  const outline = `M${points.map(point => point.join(' ')).join('L')}L${last[0]} ${baseY}L${first[0]} ${baseY}Z`
  let caps = ''

  for (let index = 1; index < points.length - 1; index++) {
    const previous = points[index - 1]!
    const peak = points[index]!
    const next = points[index + 1]!
    if (peak[1] > previous[1] || peak[1] > next[1]) continue

    const left = lerp(peak, previous, 0.4)
    const right = lerp(peak, next, 0.4)
    const jagged = [0.2, 0.4, 0.6, 0.8].map((t, step) => {
      const [x, y] = lerp(right, left, t)
      return `L${f(x)} ${f(y + (step % 2 === 0 ? 4 : -2))}`
    })
    caps += `M${peak.join(' ')}L${f(right[0])} ${f(right[1])}${jagged.join('')}L${f(left[0])} ${f(left[1])}Z`
  }

  return { caps, outline }
}

function createForestRow(
  seed: number,
  baseY: number,
  minHeight: number,
  maxHeight: number,
  step: number,
) {
  const random = createRandom(seed)
  let body = ''
  let snow = ''

  for (let x = GLASS.x - 6; x < GLASS.x + GLASS.width + 6; x += step * (0.7 + random() * 0.6)) {
    const height = minHeight + random() * (maxHeight - minHeight)
    const half = height * 0.32
    const base = baseY + random() * 5
    const top = base - height

    body += `M${f(x)} ${f(top)}L${f(x + half * 0.7)} ${f(base - height * 0.45)}L${f(x + half)} ${f(base)}L${f(x - half)} ${f(base)}L${f(x - half * 0.7)} ${f(base - height * 0.45)}Z`
    snow += `M${f(x)} ${f(top)}L${f(x + half * 0.36)} ${f(top + height * 0.34)}L${f(x + half * 0.1)} ${f(top + height * 0.3)}L${f(x - half * 0.14)} ${f(top + height * 0.37)}L${f(x - half * 0.36)} ${f(top + height * 0.33)}Z`
  }

  return { body, snow }
}

function createGarland() {
  const random = createRandom(101)
  const spine: Point[] = [
    ...sampleCubic([50, 168], [42, 100], [56, 44], [104, 36], 14),
    ...Array.from({ length: 57 }, (_, index): Point => {
      const x = 112 + index * 9
      return [x, 37 + Math.sin(x / 34) * 2 + Math.max(0, 300 - x) / 90]
    }),
    ...sampleCubic([616, 36], [664, 44], [678, 100], [670, 168], 14).slice(1),
  ]
  const blobs = ['', '', '']
  const needles = ['', '', '']
  let berries = ''
  const cones: { angle: number; x: number; y: number }[] = []
  const lights: Light[] = []

  for (const [index, [x, y]] of spine.entries()) {
    for (let blob = 0; blob < 2; blob++) {
      const color = Math.floor(random() * 3)
      blobs[color] += createCirclePath(
        x + (random() - 0.5) * 6,
        y + (random() - 0.5) * 6,
        6.5 + random() * 3,
      )
    }

    for (let needle = 0; needle < 4; needle++) {
      const color = Math.floor(random() * 3)
      const angle = random() * Math.PI * 2
      const length = 6 + random() * 5
      needles[color] +=
        `M${f(x + (random() - 0.5) * 6)} ${f(y + (random() - 0.5) * 6)}l${f(Math.cos(angle) * length)} ${f(Math.sin(angle) * length)}`
    }

    if (index % 6 === 3) {
      for (const [dx, dy] of [
        [-2.6, 1],
        [2.4, 1.6],
        [0, -1.8],
      ] as Point[]) {
        berries += createCirclePath(x + dx, y + dy + 4, 2.3)
      }
    }

    if (index % 11 === 6) {
      cones.push({ x: f(x), y: f(y + 5), angle: Math.round(random() * 60 - 30) })
    }

    if (index % 3 === 1) {
      lights.push(createLight(x, y + 3 + random() * 4, 'fairy', 1, lights.length))
    }
  }

  return { blobs, needles, berries, cones, lights }
}

function createStrand(start: Point, control1: Point, control2: Point, end: Point) {
  const points = sampleCubic(start, control1, control2, end, 10).slice(1)

  return {
    path: `M${start.join(' ')}C${control1.join(' ')} ${control2.join(' ')} ${end.join(' ')}`,
    lights: points.map(([x, y], index) => createLight(x, y + 2, 'fairy', 0.85, index)),
  }
}

function createLightStrings(strings: StringSpec[]) {
  return strings.map(({ anchors, perSegment, sag, size }) => {
    const lights: Light[] = []
    let path = ''

    for (const [segment, start] of anchors.entries()) {
      const end = anchors[segment + 1]
      if (!end) break

      const control: Point = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2 + sag * 2]
      path ||= `M${start.join(' ')}`
      path += `Q${control.join(' ')} ${end.join(' ')}`

      for (let step = 1; step <= perSegment; step++) {
        const [x, y] = getQuadraticPoint(start, control, end, step / (perSegment + 1))
        lights.push(createLight(x, y, 'bulb', size, lights.length))
      }
    }

    return { lights, path }
  })
}

function createLight(
  x: number,
  y: number,
  kind: Light['kind'],
  size: number,
  index: number,
): Light {
  const colorIndex = index % BULB_COLORS.length

  return {
    x: f(x),
    y: f(y),
    kind,
    size,
    angle: index % 2 === 0 ? -12 : 12,
    color: kind === 'fairy' ? FAIRY_COLOR : BULB_COLORS[colorIndex]!,
    colorIndex,
    cx: f(x),
    cy: f(y),
    on: 0,
  }
}

function scheduleLights(groups: Light[][]) {
  let index = 0

  return groups.map(group =>
    group.map(light => Object.assign(light, { on: f(0.4 + index++ * 0.045, 2) })),
  )
}

function createIcicles(seed: number, y: number, minLength: number, maxLength: number) {
  const random = createRandom(seed)
  let path = ''

  for (let x = GLASS.x + 4; x < GLASS.x + GLASS.width - 4; x += 5 + random() * 11) {
    if (random() < 0.18) continue

    const length = minLength + random() ** 2 * (maxLength - minLength)
    const half = 0.9 + random() * 0.9
    path += `M${f(x - half)} ${y}L${f(x + (random() - 0.5) * 0.8)} ${f(y + length)}L${f(x + half)} ${y}Z`
  }

  return path
}

function createStarPath(cx: number, cy: number, outer: number, inner: number) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? outer : inner
    const angle = (Math.PI / 5) * index - Math.PI / 2

    return `${f(cx + radius * Math.cos(angle))} ${f(cy + radius * Math.sin(angle))}`
  })

  return `M${points.join('L')}Z`
}

function createCapPath(x: number, y: number, width: number, height = 10) {
  const w = width
  const h = height

  return [
    `M${x} ${f(y + 2)}`,
    `C${x} ${f(y - h * 0.7)} ${f(x + w * 0.35)} ${f(y - h * 1.05)} ${f(x + w * 0.5)} ${f(y - h * 0.55)}`,
    `C${f(x + w * 0.65)} ${f(y - h * 1.1)} ${f(x + w)} ${f(y - h * 0.8)} ${f(x + w)} ${f(y + 1)}`,
    `C${f(x + w)} ${f(y + h * 0.45)} ${f(x + w * 0.78)} ${f(y + h * 0.35)} ${f(x + w * 0.68)} ${f(y + h * 0.25)}`,
    `C${f(x + w * 0.6)} ${f(y + h * 0.9)} ${f(x + w * 0.45)} ${f(y + h * 0.9)} ${f(x + w * 0.4)} ${f(y + h * 0.25)}`,
    `C${f(x + w * 0.25)} ${f(y + h * 0.45)} ${x} ${f(y + h * 0.5)} ${x} ${f(y + 2)}Z`,
  ].join('')
}

function createSnowPane(top: number, bottom: number, seed: number) {
  const height = bottom - top
  const share = height / GLASS.height

  return {
    height,
    style: {
      left: toPercent(GLASS.x, SCENE_WIDTH),
      top: toPercent(top, SCENE_HEIGHT),
      width: toPercent(GLASS.width, SCENE_WIDTH),
      height: toPercent(height, SCENE_HEIGHT),
    },
    layers: [
      {
        key: 'far',
        opacity: 0.55,
        flakes: createFlakes(seed * 7, Math.round(52 * share), 0.7, 1.3, height),
        glyphs: '',
      },
      {
        key: 'mid',
        opacity: 0.85,
        flakes: createFlakes(seed * 19, Math.round(32 * share), 1.2, 2, height),
        glyphs: createSnowflakeGlyphs(seed * 83, Math.round(5 * share), height),
      },
      {
        key: 'near',
        opacity: 0.92,
        flakes: createFlakes(seed * 41, Math.round(14 * share), 2, 3, height),
        glyphs: '',
      },
    ],
  }
}

function createFlakes(
  seed: number,
  count: number,
  minRadius: number,
  maxRadius: number,
  height: number,
) {
  const random = createRandom(seed)
  let path = ''

  for (let index = 0; index < count; index++) {
    const x = -12 + random() * (GLASS.width + 24)
    const y = random() * height
    const r = minRadius + random() * (maxRadius - minRadius)
    path += createCirclePath(x, y, r) + createCirclePath(x, y + height, r)
  }

  return path
}

function createSnowflakeGlyphs(seed: number, count: number, height: number) {
  const random = createRandom(seed)
  let path = ''

  for (let index = 0; index < count; index++) {
    const x = random() * GLASS.width
    const y = random() * height
    const r = 3.5 + random() * 2

    for (const offset of [0, height]) {
      for (let arm = 0; arm < 3; arm++) {
        const angle = (Math.PI / 3) * arm + Math.PI / 2
        const dx = Math.cos(angle) * r
        const dy = Math.sin(angle) * r
        path += `M${f(x - dx)} ${f(y + offset - dy)}L${f(x + dx)} ${f(y + offset + dy)}`
      }
    }
  }

  return path
}

function toPercent(value: number, total: number) {
  return `${f((value / total) * 100, 3)}%`
}

function createCasingPieces() {
  const { x0, y0, x1, y1, size } = CASING
  const [ix0, iy0, ix1, iy1] = [x0 + size, y0 + size, x1 - size, y1 - size]

  return {
    top: `M${x0} ${y0}H${x1}L${ix1} ${iy0}H${ix0}Z`,
    right: `M${x1} ${y0}V${y1}L${ix1} ${iy1}V${iy0}Z`,
    bottom: `M${x1} ${y1}H${x0}L${ix0} ${iy1}H${ix1}Z`,
    left: `M${x0} ${y1}V${y0}L${ix0} ${iy0}V${iy1}Z`,
    seams: `M${x0} ${y0}L${ix0} ${iy0}M${x1} ${y0}L${ix1} ${iy0}M${x1} ${y1}L${ix1} ${iy1}M${x0} ${y1}L${ix0} ${iy1}`,
    inner: createRectPath(ix0, iy0, ix1 - ix0, iy1 - iy0),
  }
}

function createGrain() {
  const random = createRandom(57)
  let dark = ''
  let light = ''

  function addLine(from: Point, to: Point, isVertical: boolean) {
    const length = isVertical ? to[1] - from[1] : to[0] - from[0]
    const steps = Math.max(2, Math.round(length / 46))
    let path = `M${f(from[0])} ${f(from[1])}`

    for (let step = 1; step <= steps; step++) {
      const [x, y] = lerp(from, to, step / steps)
      const [cx, cy] = lerp(from, to, (step - 0.5) / steps)
      const wobble = (random() - 0.5) * 2.4
      path += isVertical
        ? `Q${f(cx + wobble)} ${f(cy)} ${f(x)} ${f(y)}`
        : `Q${f(cx)} ${f(cy + wobble)} ${f(x)} ${f(y)}`
    }

    if (random() > 0.35) dark += path
    else light += path
  }

  for (const y of [44, 47.5, 51, 54.5, 58, 61.5]) addLine([92, y], [628, y], false)
  for (const y of [458.5, 462, 465.5, 469, 472.5, 476]) addLine([92, y], [628, y], false)
  for (const x of [63.5, 67, 70.5, 74, 77.5, 81]) addLine([x, 92], [x, 428], true)
  for (const x of [639, 642.5, 646, 649.5, 653, 656.5]) addLine([x, 92], [x, 428], true)

  return { dark, light }
}

function sampleCubic(p0: Point, p1: Point, p2: Point, p3: Point, count: number): Point[] {
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = index / count
    const u = 1 - t

    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]
  })
}

function getQuadraticPoint(start: Point, control: Point, end: Point, t: number): Point {
  const u = 1 - t

  return [
    u * u * start[0] + 2 * u * t * control[0] + t * t * end[0],
    u * u * start[1] + 2 * u * t * control[1] + t * t * end[1],
  ]
}

function lerp(from: Point, to: Point, t: number): Point {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
}

function createCirclePath(x: number, y: number, r: number) {
  return createEllipsePath(x, y, r, r)
}

function createEllipsePath(x: number, y: number, rx: number, ry: number) {
  return `M${f(x - rx)} ${f(y)}a${f(rx)} ${f(ry)} 0 1 0 ${f(rx * 2)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-rx * 2)} 0Z`
}

function createRectPath(x: number, y: number, width: number, height: number) {
  return `M${x} ${y}h${width}v${height}h${-width}Z`
}

function createRandom(seed: number) {
  let state = seed

  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function f(value: number, digits = 1) {
  const factor = 10 ** digits

  return Math.round(value * factor) / factor
}
</script>

<template>
  <div class="noodle-christmas">
    <svg
      width="720"
      height="480"
      viewBox="0 0 720 480"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      :aria-label="$t('alt_logo')"
      class="noodle-christmas-art"
    >
      <defs>
        <clipPath :id="`${uid}-box-top`">
          <rect x="230" y="250" width="90" height="102" />
        </clipPath>
        <clipPath :id="`${uid}-glass`">
          <rect :x="GLASS.x" :y="GLASS.y" :width="GLASS.width" :height="GLASS.height" />
        </clipPath>
        <linearGradient :id="`${uid}-sky`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#141b46" />
          <stop offset="0.26" stop-color="#2e3a7c" />
          <stop offset="0.44" stop-color="#6a68b0" />
          <stop offset="0.56" stop-color="#c493bd" />
          <stop offset="0.66" stop-color="#ffc4a3" />
          <stop offset="1" stop-color="#ffd9b8" />
        </linearGradient>
        <radialGradient :id="`${uid}-horizon`" cx="0.5" cy="1" r="0.8">
          <stop offset="0" stop-color="#ffd2a8" stop-opacity="0.75" />
          <stop offset="1" stop-color="#ffd2a8" stop-opacity="0" />
        </radialGradient>
        <radialGradient :id="`${uid}-moon-glow`">
          <stop offset="0" stop-color="#fff6de" stop-opacity="0.45" />
          <stop offset="1" stop-color="#fff6de" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="`${uid}-mountain`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#a5a4da" />
          <stop offset="1" stop-color="#cbbbe3" />
        </linearGradient>
        <linearGradient :id="`${uid}-snow-shade`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#e6e7f8" />
          <stop offset="1" stop-color="#c7cdee" />
        </linearGradient>
        <linearGradient :id="`${uid}-snow`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff" />
          <stop offset="1" stop-color="#dfe2f6" />
        </linearGradient>
        <radialGradient :id="`${uid}-snow-ball`" cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stop-color="#ffffff" />
          <stop offset="0.7" stop-color="#eef0fb" />
          <stop offset="1" stop-color="#cdd2ee" />
        </radialGradient>
        <radialGradient :id="`${uid}-glow`">
          <stop offset="0" stop-color="#fff1c4" stop-opacity="0.95" />
          <stop offset="0.35" stop-color="#ffd27a" stop-opacity="0.4" />
          <stop offset="1" stop-color="#ffc861" stop-opacity="0" />
        </radialGradient>
        <radialGradient :id="`${uid}-star-glow`">
          <stop offset="0" stop-color="#ffe7a0" stop-opacity="0.8" />
          <stop offset="1" stop-color="#ffd25e" stop-opacity="0" />
        </radialGradient>
        <radialGradient :id="`${uid}-warm-glow`">
          <stop offset="0" stop-color="#ffcf6b" stop-opacity="0.7" />
          <stop offset="1" stop-color="#ffb347" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="`${uid}-shooting`" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0.95" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </linearGradient>
        <linearGradient :id="`${uid}-frost`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0" />
          <stop offset="1" stop-color="#fff" stop-opacity="0.35" />
        </linearGradient>
        <radialGradient :id="`${uid}-frost-corner`">
          <stop offset="0" stop-color="#fff" stop-opacity="0.5" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="`${uid}-wood-top`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#d39a5e" />
          <stop offset="1" stop-color="#b0743f" />
        </linearGradient>
        <linearGradient :id="`${uid}-wood-left`" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#c6894f" />
          <stop offset="1" stop-color="#a56c3a" />
        </linearGradient>
        <linearGradient :id="`${uid}-wood-right`" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#a06839" />
          <stop offset="1" stop-color="#8d5b2f" />
        </linearGradient>
        <linearGradient :id="`${uid}-wood-bottom`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#9b6535" />
          <stop offset="1" stop-color="#875629" />
        </linearGradient>
        <linearGradient :id="`${uid}-sash`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8f5d33" />
          <stop offset="1" stop-color="#774a26" />
        </linearGradient>
        <linearGradient :id="`${uid}-sign`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#b97d47" />
          <stop offset="1" stop-color="#94602f" />
        </linearGradient>
      </defs>

      <rect x="62" y="46" width="600" height="440" fill="#000" opacity="0.06" />
      <rect x="64" y="52" width="600" height="440" fill="#000" opacity="0.04" />

      <path
        v-for="(strand, index) in WALL_STRANDS"
        :key="`strand-${index}`"
        :d="strand.path"
        stroke="#4a3b2c"
        stroke-width="0.8"
        opacity="0.7"
      />
      <g
        v-for="(group, groupIndex) in WALL_LAYER.glows"
        :key="`wall-glow-${groupIndex}`"
        :class="`noodle-christmas-breathe noodle-christmas-breathe-${groupIndex}`"
      >
        <circle
          v-for="light in group"
          :key="`${light.x}-${light.y}`"
          class="noodle-christmas-glow"
          :cx="light.cx"
          :cy="light.cy"
          :r="11 * light.size"
          :fill="url('glow')"
          :style="lightStyle(light)"
        />
      </g>
      <circle
        v-for="light in WALL_LAYER.all"
        :key="`wall-${light.x}-${light.y}`"
        class="noodle-christmas-fairy"
        :cx="light.x"
        :cy="light.y"
        :r="2.3 * light.size"
        :fill="light.color"
        :style="lightStyle(light)"
      />

      <g :clip-path="url('glass')">
        <rect
          :x="GLASS.x"
          :y="GLASS.y"
          :width="GLASS.width"
          :height="GLASS.height"
          :fill="url('sky')"
        />
        <rect x="96" y="180" width="528" height="150" :fill="url('horizon')" />

        <g
          v-for="(group, index) in STARS"
          :key="`stars-${index}`"
          :class="`noodle-christmas-twinkle noodle-christmas-twinkle-${index}`"
        >
          <path
            v-for="([x, y, size], sparkle) in group.sparkles"
            :key="`sparkle-${sparkle}`"
            :d="SPARKLE_PATH"
            :transform="`translate(${x} ${y}) scale(${size})`"
            fill="#ffe3a0"
          />
          <circle
            v-for="([x, y], dot) in group.dots"
            :key="`dot-${dot}`"
            :cx="x"
            :cy="y"
            r="1.1"
            fill="#eef2ff"
            opacity="0.85"
          />
        </g>

        <circle cx="568" cy="112" r="48" :fill="url('moon-glow')" />
        <circle cx="568" cy="112" r="14" fill="#fff6de" />
        <circle cx="563" cy="108" r="3" fill="#f1e2bf" opacity="0.7" />
        <circle cx="572" cy="117" r="2" fill="#f1e2bf" opacity="0.6" />

        <g transform="translate(352 96) rotate(-16)">
          <g class="noodle-christmas-shooting">
            <path d="M0-.9L60 0 0 .9Z" :fill="url('shooting')" />
            <circle r="1.4" fill="#fff" />
          </g>
        </g>

        <ellipse cx="236" cy="236" rx="96" ry="5" fill="#ffe7f0" opacity="0.28" />
        <ellipse cx="482" cy="224" rx="74" ry="4" fill="#ffe7f0" opacity="0.22" />

        <path :d="MOUNTAINS.outline" :fill="url('mountain')" />
        <path :d="MOUNTAINS.caps" fill="#f6f2ff" />

        <path :d="FOREST_BACK.body" fill="#6f7fbb" />
        <path :d="FOREST_BACK.snow" fill="#eef0ff" />
        <path :d="FOREST_FRONT.body" fill="#4d6a8c" />
        <path :d="FOREST_FRONT.snow" fill="#f1f2ff" />

        <path d="M96 318Q200 304 300 312T500 308T624 312V444H96Z" :fill="url('snow-shade')" />

        <circle cx="140" cy="308" r="24" :fill="url('warm-glow')" />
        <rect x="122" y="298" width="36" height="26" fill="#9b5a3c" />
        <path
          d="M122 303.5h36M122 309h36M122 314.5h36M122 320h36"
          stroke="#7a4430"
          stroke-width="0.6"
        />
        <rect x="150" y="280" width="5" height="11" fill="#6d4128" />
        <path d="M117 300L140 280L163 300Z" fill="#5b3644" />
        <path d="M115.6 300.4L140 278L164.4 300.4L161.6 302L140 283.2L118.4 302Z" fill="#fbfdff" />
        <rect x="149" y="278.6" width="7" height="2.4" rx="1.2" fill="#fbfdff" />
        <rect x="125.5" y="305" width="8" height="7" rx="0.6" fill="#ffd27a" />
        <rect x="146.5" y="305" width="8" height="7" rx="0.6" fill="#ffd27a" />
        <path
          d="M129.5 305v7M125.5 308.5h8M150.5 305v7M146.5 308.5h8"
          stroke="#7a4430"
          stroke-width="0.6"
        />
        <rect x="136" y="309" width="8" height="15" rx="0.6" fill="#5a331b" />
        <circle cx="140" cy="313.4" r="2.2" stroke="#2f8a57" stroke-width="1.3" />
        <circle cx="140" cy="315.6" r="0.8" fill="#d8312f" />
        <g>
          <circle class="noodle-christmas-smoke" cx="152.5" cy="274" r="3" fill="#f4f1fb" />
          <circle class="noodle-christmas-smoke" cx="152.5" cy="274" r="3" fill="#f4f1fb" />
          <circle class="noodle-christmas-smoke" cx="152.5" cy="274" r="3" fill="#f4f1fb" />
        </g>
        <path d="M112 326Q140 318 172 326V334H112Z" :fill="url('snow-shade')" />

        <g v-for="(tree, index) in GROVE" :key="`grove-${index}`">
          <template v-for="(tier, tierIndex) in tree" :key="tierIndex">
            <path :d="tier.body" fill="#2b7350" />
            <path :d="tier.shade" fill="#205c41" />
            <path :d="tier.snow" :fill="url('snow')" />
          </template>
        </g>

        <circle cx="200" cy="295" r="14" :fill="url('glow')" opacity="0.8" />
        <rect x="199.1" y="296" width="1.8" height="36" fill="#2b2838" />
        <rect x="197.7" y="329.5" width="4.6" height="3" rx="0.6" fill="#2b2838" />
        <path d="M197 292.6h6l-1 4.2h-4Z" fill="#2b2838" />
        <rect x="198.2" y="293.3" width="3.6" height="2.8" fill="#ffe29a" />
        <ellipse cx="200" cy="292.4" rx="3.8" ry="1.2" fill="#fbfdff" />

        <rect x="549" y="292" width="3" height="38" fill="#7a4a26" />
        <rect x="616" y="292" width="3" height="38" fill="#7a4a26" />
        <rect x="566" y="268" width="2" height="12" fill="#6b4220" />
        <rect x="600" y="268" width="2" height="12" fill="#6b4220" />
        <path d="M543 285Q548 277 560 279T584 278T608 279T625 285Z" fill="#fbfdff" />
        <rect
          x="558"
          y="263"
          width="52"
          height="10"
          rx="1.5"
          :fill="url('sign')"
          stroke="#6b4220"
          stroke-width="0.6"
        />
        <text
          x="584"
          y="270.2"
          text-anchor="middle"
          class="font-mono"
          font-size="5.4"
          font-weight="700"
          fill="#fff4dc"
        >
          hot chestnuts
        </text>
        <path :d="createCapPath(561, 263, 20, 3)" fill="#fbfdff" />
        <path
          v-for="(stripe, index) in AWNING_STRIPES"
          :key="`stripe-${index}`"
          :d="stripe.d"
          :fill="stripe.fill"
        />
        <g class="noodle-christmas-vendor">
          <path d="M567 312L568 302Q574 298.6 580 302L581 312Z" fill="#3f6aa8" />
          <rect x="571" y="304" width="6" height="8" fill="#f2ede2" />
          <circle cx="574" cy="296.6" r="3.8" fill="#f2c6a0" />
          <path d="M570.3 297Q574 304 577.7 297Q574 299.4 570.3 297Z" fill="#f4f4f8" />
          <g class="noodle-christmas-vendor-hat">
            <path d="M570 295Q570.4 290 574 289.8Q577.6 290 578 295Z" fill="#d63b35" />
            <circle cx="577" cy="289.6" r="1.3" fill="#fbfdff" />
          </g>
          <circle cx="572.7" cy="296" r="0.45" fill="#2b2b3a" />
          <circle cx="575.5" cy="296" r="0.45" fill="#2b2b3a" />
          <circle cx="574.1" cy="297.4" r="0.8" fill="#e98a7a" />
        </g>
        <g>
          <circle class="noodle-christmas-steam" cx="599" cy="297" r="2.4" fill="#fbf7ff" />
          <circle class="noodle-christmas-steam" cx="599" cy="297" r="2.4" fill="#fbf7ff" />
          <circle class="noodle-christmas-steam" cx="599" cy="297" r="2.4" fill="#fbf7ff" />
        </g>
        <rect x="590" y="302" width="18" height="10" rx="2" fill="#3b3b45" />
        <rect x="592" y="308.6" width="14" height="1.8" rx="0.9" fill="#ff9a3c" />
        <ellipse cx="599" cy="302" rx="9" ry="2" fill="#2a2a32" />
        <path
          d="M592.6 301.2a1.5 1.2 0 1 0 3 0a1.5 1.2 0 1 0-3 0ZM596.2 300.4a1.5 1.2 0 1 0 3 0a1.5 1.2 0 1 0-3 0ZM599.8 301.2a1.5 1.2 0 1 0 3 0a1.5 1.2 0 1 0-3 0ZM603 300.6a1.5 1.2 0 1 0 3 0a1.5 1.2 0 1 0-3 0Z"
          fill="#7a3e1e"
        />
        <rect x="548" y="312" width="72" height="18" fill="#9a6436" />
        <path d="M548 318.5H620M548 324.5H620" stroke="#6b4220" stroke-width="0.6" opacity="0.5" />
        <g transform="rotate(-4 561 322)">
          <rect
            x="552"
            y="315"
            width="18"
            height="13"
            rx="1"
            fill="#283830"
            stroke="#8a5a32"
            stroke-width="1"
          />
          <text
            x="561"
            y="319.8"
            text-anchor="middle"
            class="font-mono"
            font-size="3"
            fill="#f6f2e8"
          >
            npm i
          </text>
          <text
            x="561"
            y="323.3"
            text-anchor="middle"
            class="font-mono"
            font-size="2.5"
            fill="#f6f2e8"
          >
            chestnuts
          </text>
          <text
            x="561"
            y="326.4"
            text-anchor="middle"
            class="font-mono"
            font-size="2.1"
            fill="#ffd66b"
          >
            MIT ♥
          </text>
        </g>
        <g
          v-for="(group, groupIndex) in STAND_LAYER.glows"
          :key="`stand-glow-${groupIndex}`"
          :class="`noodle-christmas-breathe noodle-christmas-breathe-${groupIndex}`"
        >
          <circle
            v-for="light in group"
            :key="`${light.x}-${light.y}`"
            class="noodle-christmas-glow"
            :cx="light.cx"
            :cy="light.cy"
            :r="9 * light.size"
            :fill="url('glow')"
            :style="lightStyle(light)"
          />
        </g>
        <circle
          v-for="light in STAND_LAYER.all"
          :key="`stand-${light.x}-${light.y}`"
          class="noodle-christmas-fairy"
          :cx="light.x"
          :cy="light.y"
          :r="2 * light.size"
          :fill="light.color"
          :style="lightStyle(light)"
        />

        <circle
          cx="360"
          cy="172"
          r="24"
          class="noodle-christmas-star-glow"
          :fill="url('star-glow')"
        />
        <template v-for="(tier, index) in CENTER_TREE" :key="`center-${index}`">
          <path :d="tier.body" fill="#2f8057" />
          <path :d="tier.shade" fill="#236848" />
          <path :d="tier.snow" :fill="url('snow')" />
        </template>
        <g v-for="(ornament, index) in ORNAMENTS" :key="`ornament-${index}`">
          <rect
            :x="ornament.x - 1.2"
            :y="ornament.y - ornament.r - 1.6"
            width="2.4"
            height="2"
            rx="0.4"
            fill="#d9b25a"
          />
          <circle :cx="ornament.x" :cy="ornament.y" :r="ornament.r" :fill="ornament.color" />
          <circle
            :cx="ornament.x - ornament.r * 0.35"
            :cy="ornament.y - ornament.r * 0.35"
            :r="ornament.r * 0.3"
            fill="#fff"
            opacity="0.7"
          />
        </g>
        <path
          :d="STAR_PATH"
          transform="rotate(9 360 176)"
          fill="#ffcc4d"
          stroke="#f0a92e"
          stroke-width="1"
          stroke-linejoin="round"
        />

        <path
          v-for="(string, index) in TREE_STRINGS"
          :key="`tree-string-${index}`"
          :d="string.path"
          stroke="#24412f"
          stroke-width="0.8"
        />
        <g
          v-for="(group, groupIndex) in TREE_LAYER.glows"
          :key="`tree-glow-${groupIndex}`"
          :class="`noodle-christmas-breathe noodle-christmas-breathe-${groupIndex}`"
        >
          <circle
            v-for="light in group"
            :key="`${light.x}-${light.y}`"
            class="noodle-christmas-glow"
            :cx="light.cx"
            :cy="light.cy"
            :r="10 * light.size"
            :fill="url('glow')"
            :style="lightStyle(light)"
          />
        </g>
        <g
          v-for="light in TREE_LAYER.all"
          :key="`tree-${light.x}-${light.y}`"
          :transform="getBulbTransform(light)"
        >
          <rect x="-1.5" y="-0.6" width="3" height="2.4" rx="0.5" fill="#24412f" />
          <ellipse cy="4.7" rx="2.7" ry="3.7" fill="#3b352f" />
        </g>
        <g
          v-for="(group, colorIndex) in TREE_LAYER.colors"
          :key="`tree-tint-${colorIndex}`"
          class="noodle-christmas-tint"
          :style="tintStyle(colorIndex)"
        >
          <ellipse
            v-for="light in group"
            :key="`${light.x}-${light.y}`"
            class="noodle-christmas-bulb"
            :transform="getBulbTransform(light)"
            cy="4.7"
            rx="2.7"
            ry="3.7"
            :style="lightStyle(light)"
          />
        </g>
        <path :d="TREE_LAYER.highlights" fill="#fff" opacity="0.6" />

        <g transform="translate(560 206) scale(1.15)">
          <g class="noodle-christmas-sleigh">
            <g class="noodle-christmas-sleigh-wave">
              <g class="noodle-christmas-sleigh-tilt" fill="#1b2150" stroke="#1b2150">
                <path d="M-2 0C-3-6 5-8 13-6L15 0Q7 3-2 0Z" fill="#c9343a" stroke="none" />
                <path d="M-4 2.4Q7 4.4 18 1.2" stroke="#e9c46a" stroke-width="0.9" fill="none" />
                <circle cx="12.4" cy="-7.6" r="3.2" fill="#8a5a3c" stroke="none" />
                <circle cx="6.6" cy="-8" r="2.6" fill="#d63b35" stroke="none" />
                <circle cx="5.8" cy="-11.4" r="1.5" fill="#f2c6a0" stroke="none" />
                <path d="M4.4-12.2L6-15.6L7.4-12Z" fill="#d63b35" stroke="none" />
                <circle cx="6.1" cy="-15.8" r="0.7" fill="#fff" stroke="none" />
                <path d="M4.6-10.6Q5.8-9 7-10.6Z" fill="#fff" stroke="none" />
                <path d="M3.5-8L-36-5" stroke="#6b4a2a" stroke-width="0.5" fill="none" />
                <g
                  v-for="x in [-14, -25, -36]"
                  :key="`deer-${x}`"
                  :transform="`translate(${x} -4)`"
                  fill="#8a5a3c"
                  stroke="#6b4423"
                >
                  <ellipse rx="3.8" ry="1.6" stroke="none" />
                  <path
                    d="M-3.2-.6L-5-3.4M-2.6 1L-4.4 3.6M-1.6 1L-.2 3.8M2.4 1L4.6 3M3 .6L5.2 2.2M-5-3.4L-6.6-4.6M-5-3.4L-4.6-6M-5.4-4L-7.2-3.6"
                    stroke-width="0.6"
                    fill="none"
                  />
                  <circle cx="-5.4" cy="-3" r="1.1" stroke="none" />
                </g>
                <circle cx="-42.5" cy="-7" r="2.4" :fill="url('glow')" stroke="none" />
                <circle cx="-42.5" cy="-7" r="0.9" fill="#ff4a4a" stroke="none" />
              </g>
            </g>
          </g>
        </g>

        <g :transform="LOGO_TRANSFORM">
          <g
            transform="translate(5 7)"
            fill="#27315f"
            stroke="#27315f"
            stroke-width="7"
            stroke-linejoin="round"
          >
            <g transform="translate(0 14.602)">
              <path v-for="(d, index) in LOGO_LETTERS" :key="index" :d="d" />
              <path :d="LOGO_SLASH" />
            </g>
            <path
              v-for="([x, y, width], index) in LETTER_CAPS"
              :key="`cap-shadow-${index}`"
              :d="createCapPath(x, y, width)"
            />
          </g>
          <g transform="translate(0 14.602)">
            <path
              v-for="(d, index) in LOGO_LETTERS"
              :key="index"
              :d="d"
              fill="#f8f9ff"
              stroke="#3a4580"
              stroke-width="2.5"
              stroke-linejoin="round"
              paint-order="stroke"
            />
            <path
              :d="LOGO_SLASH"
              fill="var(--accent)"
              stroke="#3a4580"
              stroke-width="2.5"
              stroke-linejoin="round"
              paint-order="stroke"
            />
          </g>
          <g v-for="([x, y, width], index) in LETTER_CAPS" :key="`cap-${index}`">
            <path :d="createCapPath(x, y + 3, width)" fill="#c3c9e8" />
            <path :d="createCapPath(x, y, width)" fill="#ffffff" />
          </g>
        </g>

        <path :d="LETTER_STRING.path" stroke="#1d2340" stroke-width="1.2" />
        <g
          v-for="(group, groupIndex) in LETTER_LAYER.glows"
          :key="`letter-glow-${groupIndex}`"
          :class="`noodle-christmas-breathe noodle-christmas-breathe-${groupIndex}`"
        >
          <circle
            v-for="light in group"
            :key="`${light.x}-${light.y}`"
            class="noodle-christmas-glow"
            :cx="light.cx"
            :cy="light.cy"
            :r="11 * light.size"
            :fill="url('glow')"
            :style="lightStyle(light)"
          />
        </g>
        <g
          v-for="light in LETTER_LAYER.all"
          :key="`letter-${light.x}-${light.y}`"
          :transform="getBulbTransform(light)"
        >
          <rect x="-1.5" y="-0.6" width="3" height="2.4" rx="0.5" fill="#1d2340" />
          <ellipse cy="4.7" rx="2.7" ry="3.7" fill="#3b352f" />
        </g>
        <g
          v-for="(group, colorIndex) in LETTER_LAYER.colors"
          :key="`letter-tint-${colorIndex}`"
          class="noodle-christmas-tint"
          :style="tintStyle(colorIndex)"
        >
          <ellipse
            v-for="light in group"
            :key="`${light.x}-${light.y}`"
            class="noodle-christmas-bulb"
            :transform="getBulbTransform(light)"
            cy="4.7"
            rx="2.7"
            ry="3.7"
            :style="lightStyle(light)"
          />
        </g>
        <path :d="LETTER_LAYER.highlights" fill="#fff" opacity="0.6" />

        <path d="M96 346Q160 334 240 342T400 340T560 344T624 338V444H96Z" :fill="url('snow')" />
        <path :d="FOOTPATH" stroke="#d3d8f0" stroke-width="7" stroke-linecap="round" />
        <path :d="FOOTPATH" stroke="#e7eaf8" stroke-width="2.6" stroke-linecap="round" />
        <path d="M96 424Q220 410 360 420T624 414V444H96Z" fill="#fbfcff" />

        <template v-for="(slot, index) in PRESENT_SLOTS" :key="`present-${index}`">
          <g v-if="slot.isDropped" class="noodle-christmas-plop" fill="#fbfdff">
            <circle
              v-for="([dx, dy, r], puff) in PLOP_PUFFS"
              :key="puff"
              :cx="slot.x + slot.width / 2 + dx"
              :cy="slot.y + dy"
              :r="r"
            />
          </g>
          <g
            :class="slot.isDropped ? 'noodle-christmas-drop' : undefined"
            :style="slot.isDropped ? DROP_STYLE : undefined"
          >
            <g :class="slot.isDropped ? 'noodle-christmas-drop-x' : undefined">
              <g :class="slot.isDropped ? 'noodle-christmas-drop-y' : undefined">
                <g
                  :class="slot.isDropped ? 'noodle-christmas-drop-swing' : undefined"
                  :style="slot.isDropped ? SWING_STYLE : undefined"
                >
                  <g
                    v-if="slot.isDropped"
                    :transform="`translate(${slot.x + slot.width / 2} ${slot.y - slot.height})`"
                  >
                    <g class="noodle-christmas-parachute">
                      <path
                        d="M-22-28L-6.5-1M-11-28.6L-3-1M11-28.6L3-1M22-28L6.5-1"
                        stroke="#6b7390"
                        stroke-width="0.5"
                      />
                      <path
                        d="M-22-28C-22-42-12-48 0-48C12-48 22-42 22-28Q16.5-31 11-28.6Q5.5-31.4 0-28.6Q-5.5-31.4-11-28.6Q-16.5-31-22-28Z"
                        fill="#e0483e"
                        stroke="#b02c27"
                        stroke-width="0.6"
                        stroke-linejoin="round"
                      />
                      <path
                        d="M-11-28.6Q-9.6-43 0-48Q-3.4-40 0-28.6Q-5.5-31.4-11-28.6ZM11-28.6Q13.6-41.6 0-48Q14.6-44.6 22-28Q16.5-31 11-28.6Z"
                        fill="#fbf6ee"
                      />
                      <path
                        d="M-17-40Q-9-46.4 0-46.6"
                        stroke="#fff"
                        stroke-width="1.2"
                        stroke-linecap="round"
                        opacity="0.5"
                      />
                    </g>
                  </g>
                  <g
                    class="noodle-christmas-present"
                    :class="{ 'noodle-christmas-present-active': activePresent === index }"
                    :style="{ '--sparkle-delay': `${index * 1.7}s` }"
                  >
                    <ellipse
                      v-if="slot.y > 360"
                      :cx="slot.x + slot.width / 2"
                      :cy="slot.y + 0.6"
                      :rx="slot.width * 0.62"
                      ry="1.8"
                      fill="#c9cdec"
                    />
                    <rect
                      :x="slot.x"
                      :y="slot.y - slot.height"
                      :width="slot.width"
                      :height="slot.height"
                      rx="1.2"
                      :fill="slot.box"
                    />
                    <rect
                      :x="slot.x"
                      :y="slot.y - 1.6"
                      :width="slot.width"
                      height="1.6"
                      rx="0.8"
                      fill="#000"
                      opacity="0.12"
                    />
                    <rect
                      :x="slot.x + slot.width / 2 - 1.5"
                      :y="slot.y - slot.height"
                      width="3"
                      :height="slot.height"
                      :fill="slot.ribbon"
                    />
                    <rect
                      :x="slot.x"
                      :y="slot.y - slot.height * 0.58"
                      :width="slot.width"
                      height="2.6"
                      :fill="slot.ribbon"
                    />
                    <path
                      :d="`M${slot.x - 0.6} ${slot.y - slot.height + 1.2}h${slot.width + 1.2}`"
                      stroke="#fbfdff"
                      stroke-width="2.6"
                      stroke-linecap="round"
                    />
                    <path
                      :transform="`translate(${slot.x + slot.width / 2} ${slot.y - slot.height})`"
                      d="M0 0c-2.6-4-7-3.2-6.4-.6s4.6 1.2 6.4.6Zm0 0c2.6-4 7-3.2 6.4-.6s-4.6 1.2-6.4.6Z"
                      :fill="slot.ribbon"
                      stroke="#00000022"
                      stroke-width="0.4"
                    />
                    <path
                      class="noodle-christmas-present-sparkle"
                      :d="SPARKLE_PATH"
                      :transform="`translate(${slot.x + slot.width + 1.5} ${slot.y - slot.height - 3}) scale(2.6)`"
                      fill="#fff6d6"
                    />
                  </g>
                </g>
              </g>
            </g>
          </g>
        </template>

        <g class="noodle-christmas-sled">
          <path d="M262 395L300 397" stroke="#cfd5ee" stroke-width="1" />
          <g transform="rotate(-2 275 388)">
            <g :clip-path="url('box-top')">
              <g transform="translate(275 352)">
                <g class="noodle-christmas-ginger">
                  <g class="noodle-christmas-ginger-wobble">
                    <path
                      d="M0 12l3-2-6-2 6-2-6-2 6-2-3-2"
                      stroke="#9aa3b5"
                      stroke-width="1.1"
                      stroke-linejoin="round"
                    />
                    <path d="M9.4-12L12.4-27" stroke="#8a5f34" stroke-width="0.9" />
                    <rect
                      x="1.4"
                      y="-34.4"
                      width="23.4"
                      height="7.6"
                      rx="1"
                      fill="#fff8ea"
                      stroke="#c9952a"
                      stroke-width="0.4"
                    />
                    <text
                      x="13.1"
                      y="-29.4"
                      text-anchor="middle"
                      class="font-mono"
                      font-size="3.6"
                      font-weight="700"
                      fill="#9b2c1e"
                    >
                      is-even
                    </text>
                    <path
                      d="M-2.6-14L-8.6-12.6Q-10.8-11.6-9.6-9.6L-3.4-10.4-5.8-2.4Q-6.2.2-3.8-.2L0-5.2 3.8-.2Q6.2.2 5.8-2.4L3.4-10.4 9.6-9.6Q10.8-11.6 8.6-12.6L2.6-14Z"
                      fill="#c47a3c"
                    />
                    <circle cy="-19.4" r="5.4" fill="#c47a3c" />
                    <path
                      d="M-8.6-11.2l1-.9 1 .9M6.6-11.2l1-.9 1 .9M-5.2-2.6l1-.9 1 .9M3.2-2.6l1-.9 1 .9"
                      stroke="#fff"
                      stroke-width="0.6"
                      stroke-linecap="round"
                    />
                    <circle cy="-11.2" r="0.9" fill="#d8312f" />
                    <circle cy="-7.8" r="0.9" fill="#2f8a57" />
                    <circle cx="-1.8" cy="-20.2" r="0.65" fill="#3b2414" />
                    <circle cx="1.8" cy="-20.2" r="0.65" fill="#3b2414" />
                    <circle cx="-3" cy="-18.2" r="0.9" fill="#ff9aa8" opacity="0.6" />
                    <circle cx="3" cy="-18.2" r="0.9" fill="#ff9aa8" opacity="0.6" />
                    <path
                      d="M-1.8-17.6Q0-16.2 1.8-17.6"
                      stroke="#fff"
                      stroke-width="0.6"
                      stroke-linecap="round"
                    />
                  </g>
                </g>
              </g>
            </g>
            <g
              v-for="(pack, index) in TINY_PACKAGES"
              :key="`pack-${index}`"
              class="noodle-christmas-pack"
              :style="{
                '--tx': `${pack.x}px`,
                '--ty': `${pack.y}px`,
                '--rot': `${pack.rotate}deg`,
              }"
            >
              <rect x="272.6" y="347" width="4.8" height="4.4" rx="0.6" :fill="pack.box" />
              <path d="M275 347v4.4M272.6 349.2h4.8" :stroke="pack.ribbon" stroke-width="0.8" />
            </g>
            <rect
              x="254"
              y="352"
              width="42"
              height="36"
              rx="1"
              fill="#c9955c"
              stroke="#8a5f34"
              stroke-width="0.8"
            />
            <path d="M254 358H296" stroke="#8a5f34" stroke-width="0.5" opacity="0.6" />
            <path
              class="noodle-christmas-flap"
              d="M254 352L275 352L271 340.6L250.4 343.4Z"
              fill="#b98a52"
              stroke="#8a5f34"
              stroke-width="0.6"
            />
            <path
              class="noodle-christmas-flap"
              d="M275 352L296 352L299.6 343.4L279 340.6Z"
              fill="#b98a52"
              stroke="#8a5f34"
              stroke-width="0.6"
            />
            <rect x="272" y="352" width="6" height="36" fill="#e3c48f" opacity="0.8" />
            <rect x="257.5" y="363" width="35" height="9.5" rx="1" fill="#f6efe2" />
            <text
              x="275"
              y="369.6"
              text-anchor="middle"
              class="font-mono"
              font-size="4.6"
              font-weight="700"
              fill="#3b2a1a"
            >
              node_modules
            </text>
            <text
              x="275"
              y="381.6"
              text-anchor="middle"
              class="font-mono"
              font-size="3.4"
              font-weight="700"
              fill="#9b2c1e"
            >
              ⚠ heavy
            </text>
            <text
              transform="rotate(180 282.5 356)"
              x="282.5"
              y="357"
              text-anchor="middle"
              class="font-mono"
              font-size="2.3"
              fill="#6b4220"
            >
              this side up ↑
            </text>
          </g>
          <path d="M248 390Q248 386.4 252 387V390H298V393H250Q246 393 248 390Z" fill="#8a3b2a" />
          <rect x="250" y="388" width="48" height="2.6" fill="#b0583a" />
          <path d="M241 395Q243 386 253 388.6L253 395Z" fill="#fbfdff" />
          <ellipse cx="275" cy="394.6" rx="26" ry="2.4" fill="#fbfdff" />
          <path d="M242.2 381.4Q248 386 252 388.6" stroke="#6b4a2a" stroke-width="0.7" />
        </g>
        <path
          class="noodle-christmas-sweat"
          d="M238 368.4Q236.8 371 238 372.2Q239.2 371 238 368.4Z"
          fill="#9fd4ff"
        />

        <g
          v-for="kid in KIDS"
          :key="kid.key"
          :class="kid.motion ? `noodle-christmas-${kid.motion}` : undefined"
        >
          <g :transform="getKidTransform(kid)">
            <g :transform="kid.isFlipped ? 'scale(-1 1)' : undefined">
              <path
                d="M-1.6-6V-.8M1.6-6V-.8"
                stroke="#3b3f5c"
                stroke-width="2.4"
                stroke-linecap="round"
              />
              <path
                d="M-2.8 0H-.4M.4 0H2.8"
                stroke="#2b2b3a"
                stroke-width="1.6"
                stroke-linecap="round"
              />
              <path
                :d="ARMS[kid.pose].path"
                :stroke="kid.coat"
                stroke-width="2.2"
                stroke-linecap="round"
              />
              <circle
                v-for="([x, y], index) in ARMS[kid.pose].hands"
                :key="index"
                :cx="x"
                :cy="y"
                r="1.15"
                :fill="kid.hat"
              />
              <path d="M-4-5.5L-3.4-13.2Q0-15 3.4-13.2L4-5.5Q0-4.6-4-5.5Z" :fill="kid.coat" />
              <path
                d="M-3.2-14.2H3"
                :stroke="kid.scarf"
                stroke-width="1.7"
                stroke-linecap="round"
              />
              <path
                d="M-2.6-14L-3.4-10.4"
                :stroke="kid.scarf"
                stroke-width="1.3"
                stroke-linecap="round"
              />
              <circle cy="-17.6" r="3.7" :fill="kid.skin" />
              <circle cx="-1" cy="-16.1" r="0.8" fill="#ff9aa8" opacity="0.55" />
              <circle cx="2.4" cy="-16.1" r="0.8" fill="#ff9aa8" opacity="0.55" />
              <circle cx="-0.6" cy="-17.6" r="0.5" fill="#2b2b3a" />
              <circle cx="1.8" cy="-17.6" r="0.5" fill="#2b2b3a" />
              <path
                v-if="kid.mouth === 'smile'"
                d="M-.1-15.6Q.7-14.8 1.6-15.6"
                stroke="#2b2b3a"
                stroke-width="0.45"
                stroke-linecap="round"
              />
              <ellipse
                v-else-if="kid.mouth === 'open'"
                cx="0.8"
                cy="-15.3"
                rx="0.75"
                ry="0.6"
                fill="#7a2b2b"
              />
              <circle v-else cx="0.9" cy="-15.3" r="0.5" fill="#7a2b2b" />
              <template v-if="kid.wearsPot">
                <path d="M-4.4-18.4Q-4.2-24 0-24Q4.2-24 4.4-18.4Z" fill="#a3acbf" />
                <path d="M-4.6-18.6H4.6" stroke="#7d869a" stroke-width="0.8" />
                <path
                  d="M4.4-20.6H8.6"
                  stroke="#5f6678"
                  stroke-width="1.2"
                  stroke-linecap="round"
                />
              </template>
              <template v-else>
                <path d="M-3.9-18.2Q-3.6-23.6 0-23.8Q3.6-23.6 3.9-18.2Z" :fill="kid.hat" />
                <rect
                  x="-4.2"
                  y="-19.4"
                  width="8.4"
                  height="1.8"
                  rx="0.9"
                  fill="#fbfdff"
                  opacity="0.9"
                />
                <circle cx="0.6" cy="-24.4" r="1.3" fill="#fbfdff" />
              </template>
            </g>
          </g>
        </g>

        <path
          d="M437 401V390.6Q449.4 385.4 462 390.6V401ZM515.6 397V386.8Q528.6 381.6 542 386.8V397Z"
          fill="#fbfdff"
          stroke="#cfd5ee"
          stroke-width="0.6"
        />
        <path
          d="M437 395.8H462M444 390V395.8M452.4 395.8V401M515.6 392H542M522.6 386V392M531.6 392V397"
          stroke="#cfd5ee"
          stroke-width="0.5"
        />
        <path
          d="M505.4 397a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0ZM508.8 397.2a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0ZM507 394.2a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0Z"
          fill="#fbfdff"
          stroke="#cfd5ee"
          stroke-width="0.4"
        />

        <g
          v-for="(shot, index) in THROWS"
          :key="`throw-${index}`"
          :style="throwStyle(shot)"
          :class="shot.isLong ? 'noodle-christmas-throw-long' : 'noodle-christmas-throw-short'"
        >
          <g class="noodle-christmas-snowball">
            <g class="noodle-christmas-snowball-arc">
              <circle
                :cx="shot.x"
                :cy="shot.y"
                r="1.9"
                fill="#fbfdff"
                stroke="#a9b2db"
                stroke-width="0.6"
              />
            </g>
          </g>
          <g class="noodle-christmas-poof" fill="#fbfdff">
            <circle :cx="shot.x + shot.dx - 2" :cy="shot.y + shot.dy - 1.4" r="0.8" />
            <circle :cx="shot.x + shot.dx + 1.8" :cy="shot.y + shot.dy - 1.8" r="0.7" />
            <circle :cx="shot.x + shot.dx" :cy="shot.y + shot.dy + 1.6" r="0.9" />
            <circle :cx="shot.x + shot.dx + 2.4" :cy="shot.y + shot.dy + 1" r="0.6" />
            <circle :cx="shot.x + shot.dx - 2.2" :cy="shot.y + shot.dy + 1.2" r="0.6" />
          </g>
        </g>

        <ellipse cx="191" cy="410.6" rx="20" ry="3.2" fill="#c9cdec" />
        <g class="noodle-christmas-snowman">
          <circle cx="190" cy="395" r="15" :fill="url('snow-ball')" />
          <circle cx="190" cy="373" r="11" :fill="url('snow-ball')" />
          <circle cx="190" cy="355.6" r="8.5" :fill="url('snow-ball')" />
          <path
            d="M180 371L167 361M170.4 364L167.6 359M200 372L213 364M209 366.6L211.6 370"
            stroke="#6b4423"
            stroke-width="1.6"
            stroke-linecap="round"
          />
          <path d="M181.6 364Q190 369.6 198.4 364L199 368.4Q190 373.6 181 368.4Z" fill="#d83a3a" />
          <path d="M194.6 367L198 381L202.6 379L198.6 366Z" fill="#c22f2f" />
          <path d="M181.4 351Q181.8 337.4 190 337Q198.2 337.4 198.6 351Z" fill="#2f8a57" />
          <rect x="180" y="348.6" width="20" height="4.8" rx="2.4" fill="#23704a" />
          <circle cx="190" cy="335.8" r="3.4" fill="#fbfdff" />
          <circle cx="187" cy="355" r="1" fill="#2b2b3a" />
          <circle cx="193" cy="355" r="1" fill="#2b2b3a" />
          <circle cx="184.6" cy="358.6" r="1.8" fill="#ff9aa8" opacity="0.6" />
          <circle cx="195.4" cy="358.6" r="1.8" fill="#ff9aa8" opacity="0.6" />
          <path d="M190 357L198 358.6L190 359.8Z" fill="#f08a24" />
          <path
            d="M186.8 361.4Q190 363.6 193.2 361.4"
            stroke="#2b2b3a"
            stroke-width="0.9"
            stroke-linecap="round"
          />
          <circle cx="190" cy="376" r="1.1" fill="#2b2b3a" />
          <circle cx="190" cy="382" r="1.1" fill="#2b2b3a" />
        </g>

        <g class="noodle-christmas-dog">
          <g class="noodle-christmas-dog-turn">
            <g class="noodle-christmas-dog-hop">
              <path
                d="M145.4 405L142.8 409.4M147 405.4L146.6 409.8M152.6 405.4L154.6 409.2M154 405L156.8 408.2"
                stroke="#9a6438"
                stroke-width="1.3"
                stroke-linecap="round"
              />
              <ellipse cx="150" cy="403.6" rx="6" ry="3.2" fill="#b07848" />
              <path
                d="M144.6 402.4Q142.4 398.6 143.6 397.4"
                stroke="#b07848"
                stroke-width="1.3"
                stroke-linecap="round"
              />
              <path d="M153.4 401.4Q154.6 403.4 153.4 405.4" stroke="#d83a3a" stroke-width="1.2" />
              <circle cx="156.6" cy="400.6" r="3" fill="#b07848" />
              <path d="M155 398.4L153.2 403.2L156.2 401Z" fill="#7a4a2a" />
              <ellipse cx="159.4" cy="401.6" rx="1.8" ry="1.3" fill="#c98e5c" />
              <circle cx="160.9" cy="401.2" r="0.6" fill="#2b2b3a" />
              <circle cx="157.4" cy="399.8" r="0.5" fill="#2b2b3a" />
              <path
                d="M158.6 403.4Q159.6 404.6 160.6 403.6"
                stroke="#e57d86"
                stroke-width="0.6"
                stroke-linecap="round"
              />
            </g>
          </g>
        </g>

        <template v-for="(tier, index) in NEAR_TREE" :key="`near-${index}`">
          <path :d="tier.body" fill="#245f44" />
          <path :d="tier.shade" fill="#1a4b36" />
          <path :d="tier.snow" :fill="url('snow')" />
        </template>

        <g transform="rotate(-3 582 392)">
          <rect x="560" y="390" width="4" height="20" fill="#7a4a26" />
          <rect x="600" y="390" width="4" height="20" fill="#7a4a26" />
          <rect
            x="552"
            y="374"
            width="60"
            height="20"
            rx="3"
            :fill="url('sign')"
            stroke="#6b4220"
            stroke-width="1.2"
          />
          <path
            d="M556 379.5Q572 378.5 583 380T608 379.5M556 389Q578 390.5 591 388.5T608 389.5"
            stroke="#6b4220"
            stroke-width="0.6"
            opacity="0.45"
          />
          <text
            x="582"
            y="388.2"
            text-anchor="middle"
            class="font-mono"
            font-size="12"
            font-weight="600"
            letter-spacing="1.2"
            fill="#fff4dc"
            stroke="#5b3518"
            stroke-width="2.4"
            paint-order="stroke"
          >
            {{ badgeLabel }}
          </text>
          <path :d="createCapPath(579, 374, 33, 5)" fill="#ffffff" />
          <g transform="translate(558 374) rotate(-18) scale(0.72)">
            <path
              d="M-10-2C-9-14-2-24 10-28C16-30 22-26 24-20C18-22 12-18 9-12C7-8 7-4 8-2Z"
              fill="#d63b35"
            />
            <path d="M8-2C7-4 7-8 9-12C12-18 18-22 24-20L22-23C14-24 6-16 4-2Z" fill="#a82a26" />
            <rect x="-13" y="-4" width="26" height="7" rx="3.5" fill="#fbfdff" />
            <circle cx="25" cy="-19" r="4.4" fill="#fbfdff" />
          </g>
        </g>

        <g class="noodle-christmas-twinkle noodle-christmas-twinkle-1">
          <path
            v-for="([x, y], index) in GLITTER"
            :key="`glitter-${index}`"
            :d="SPARKLE_PATH"
            :transform="`translate(${x} ${y}) scale(2.4)`"
            fill="#c9d4ff"
          />
        </g>

        <path
          d="M96 162V148Q112 145 132 147T176 146.5T226 147.5T280 146T330 147.5T380 146.5T436 147.5T490 146T548 147.5T600 146.5T624 148V162Z"
          fill="#fbfdff"
        />
        <path :d="ICICLES" fill="#e9f5ff" opacity="0.92" />
        <g>
          <path d="M517.6 146.6V149.2M520.4 146.8V149.4" stroke="#7a5a3a" stroke-width="0.5" />
          <path d="M515.6 142.4L510.4 140.4L511.6 144.6Z" fill="#6f5442" />
          <ellipse cx="519.4" cy="143.4" rx="4.6" ry="3.5" fill="#8a6a52" />
          <ellipse cx="521.8" cy="144.6" rx="2.6" ry="2.3" fill="#e8643c" />
          <g class="noodle-christmas-robin">
            <circle cx="522.8" cy="139.8" r="2.4" fill="#8a6a52" />
            <path d="M524.8 139.2L527.2 139.9L524.9 140.6Z" fill="#e0a030" />
            <circle cx="523.6" cy="139.3" r="0.45" fill="#1b1b24" />
            <path d="M521.6 141.6Q523 142.6 524.4 141.6" stroke="#e8643c" stroke-width="0.9" />
          </g>
        </g>
        <path
          d="M96 444V432Q118 425 146 429T206 428T270 431T340 427T410 430T480 427T550 430T624 426V444Z"
          fill="#ffffff"
        />
        <path
          d="M96 432Q118 425 146 429T206 428T270 431T340 427T410 430T480 427T550 430T624 426"
          stroke="#d7dcf3"
        />

        <rect x="96" y="392" width="528" height="52" :fill="url('frost')" />
        <circle cx="96" cy="444" r="80" :fill="url('frost-corner')" />
        <circle cx="624" cy="444" r="80" :fill="url('frost-corner')" />
        <circle cx="104" cy="150" r="46" :fill="url('frost-corner')" opacity="0.7" />
        <circle cx="624" cy="162" r="30" :fill="url('frost-corner')" opacity="0.5" />
        <g stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity="0.6">
          <path
            d="M117.6 145.6C112 141 111.6 135.4 115.4 134.6C117.6 134.2 118.4 136 118.6 137.4C119.4 135.6 121.2 134 123.2 135.2C126.2 137.4 122.8 142 117.6 145.6Z"
          />
          <circle cx="136.4" cy="138.6" r="5.6" />
          <path d="M134.4 136.6v.4M138.6 136.4v.4M133.6 140.2Q136.6 143.4 139.4 140" />
        </g>
        <path d="M200 76H246L150 444H104Z" fill="#fff" opacity="0.045" />
        <path d="M262 76H274L178 444H166Z" fill="#fff" opacity="0.035" />
        <rect
          :x="GLASS.x"
          :y="GLASS.y"
          :width="GLASS.width"
          :height="GLASS.height"
          stroke="#1a0e05"
          stroke-width="6"
          opacity="0.35"
        />
      </g>

      <path :d="SASH_PATH" fill-rule="evenodd" :fill="url('sash')" />
      <rect
        v-for="x in MUNTINS"
        :key="`muntin-${x}`"
        :x="x"
        :y="GLASS.y"
        :width="MUNTIN_SIZE"
        :height="TRANSOM_Y - GLASS.y"
        :fill="url('sash')"
      />
      <rect
        :x="GLASS.x"
        :y="TRANSOM_Y"
        :width="GLASS.width"
        :height="TRANSOM_SIZE"
        :fill="url('sash')"
      />
      <path :d="TRANSOM_HIGHLIGHT" stroke="#b98552" opacity="0.7" />
      <path :d="TRANSOM_SHADOW" stroke="#3d2210" opacity="0.6" />
      <rect
        :x="GLASS.x"
        :y="GLASS.y"
        :width="GLASS.width"
        :height="GLASS.height"
        stroke="#3d2210"
        stroke-width="1.5"
        opacity="0.7"
      />
      <path d="M84 64H636V69H89V456H84Z" fill="#1a0e05" opacity="0.28" />

      <path :d="CASING_PIECES.top" :fill="url('wood-top')" />
      <path :d="CASING_PIECES.left" :fill="url('wood-left')" />
      <path :d="CASING_PIECES.right" :fill="url('wood-right')" />
      <path :d="CASING_PIECES.bottom" :fill="url('wood-bottom')" />
      <path :d="GRAIN.dark" stroke="#5e3a1d" stroke-width="0.7" opacity="0.3" />
      <path :d="GRAIN.light" stroke="#f0c48e" stroke-width="0.7" opacity="0.25" />
      <ellipse cx="72" cy="236" rx="2.4" ry="6" fill="#6b4021" opacity="0.4" />
      <ellipse cx="72" cy="236" rx="4.6" ry="10" stroke="#6b4021" opacity="0.25" />
      <ellipse cx="648" cy="340" rx="2.2" ry="5.4" fill="#5e3a1d" opacity="0.4" />
      <ellipse cx="648" cy="340" rx="4.2" ry="9" stroke="#5e3a1d" opacity="0.25" />
      <path d="M418 45.6Q424 47.4 431 46.4" stroke="#4a2a12" stroke-width="0.6" opacity="0.35" />
      <path
        d="M71.6 337.6C68 334.4 66.4 331.4 68.6 330C70 329.2 71.2 330 71.6 331.2C72 330 73.2 329.2 74.6 330C76.8 331.4 75.2 334.4 71.6 337.6Z"
        fill="#6b4021"
        fill-opacity="0.2"
        stroke="#5a3519"
        stroke-width="0.7"
        opacity="0.6"
      />
      <g v-for="([x, y], index) in NAILS" :key="`nail-${index}`">
        <circle :cx="x" :cy="y" r="1.3" fill="#4a3424" />
        <circle :cx="x - 0.4" :cy="y - 0.4" r="0.5" fill="#c9b08a" opacity="0.7" />
      </g>
      <path :d="CASING_PIECES.seams" stroke="#5a3519" opacity="0.55" />
      <path :d="CASING_PIECES.inner" stroke="#3d2210" stroke-width="1.5" opacity="0.6" />
      <path d="M60 40.75H660M60.75 40V480" stroke="#f0c088" stroke-width="1.5" opacity="0.7" />
      <path d="M659.25 40V480M60 479.25H660" stroke="#5a3519" stroke-width="1.5" opacity="0.6" />

      <path :d="GARLAND.blobs[0]" fill="#1b4a31" />
      <path :d="GARLAND.blobs[1]" fill="#245e3d" />
      <path :d="GARLAND.blobs[2]" fill="#2d6f48" />
      <path :d="GARLAND.needles[0]" stroke="#2a6a45" stroke-width="1.6" stroke-linecap="round" />
      <path :d="GARLAND.needles[1]" stroke="#3b8a58" stroke-width="1.6" stroke-linecap="round" />
      <path :d="GARLAND.needles[2]" stroke="#58a873" stroke-width="1.4" stroke-linecap="round" />
      <g
        v-for="(cone, index) in GARLAND.cones"
        :key="`cone-${index}`"
        :transform="`translate(${cone.x} ${cone.y}) rotate(${cone.angle})`"
      >
        <ellipse rx="4" ry="6.5" fill="#7a4a26" />
        <path
          d="M-3.4-2.5Q0-.5 3.4-2.5M-3.8 1Q0 3 3.8 1M-2.8 4.2Q0 5.8 2.8 4.2"
          stroke="#4e2c14"
          stroke-width="0.8"
        />
      </g>
      <path :d="GARLAND.berries" fill="#d8312f" />
      <path :d="LOOSE_WIRE" stroke="#3a3026" stroke-width="0.7" />

      <g transform="translate(360 38) rotate(-4)">
        <path d="M0 2C-8-12-24-12-22-2C-20 8-6 6 0 2Z" fill="#d23a3a" />
        <path d="M0 2C8-11 22-10 21-1C19 7 6 6 0 2Z" fill="#d23a3a" />
        <path d="M0 2C-6-4-14-6-16-2C-12-2-6 0 0 2Z" fill="#9e1f1f" />
        <path d="M0 2C6-4 13-5 15-1C11-1.6 6 0 0 2Z" fill="#9e1f1f" />
        <path d="M-3 4L-12 28L-6 25L-3 30L2 5Z" fill="#c42f2f" />
        <path d="M3 4L10 24L5 21.6L2.4 26L-2 5Z" fill="#b52828" />
        <rect x="-5" y="-3" width="10" height="10" rx="3" fill="#b52b2b" />
        <path
          d="M-18-4Q-14-9-8-7"
          stroke="#ff8a80"
          stroke-width="1.2"
          stroke-linecap="round"
          opacity="0.6"
        />
      </g>

      <g
        v-for="(group, groupIndex) in GARLAND_LAYER.glows"
        :key="`garland-glow-${groupIndex}`"
        :class="`noodle-christmas-breathe noodle-christmas-breathe-${groupIndex}`"
      >
        <circle
          v-for="light in group"
          :key="`${light.x}-${light.y}`"
          class="noodle-christmas-glow"
          :cx="light.cx"
          :cy="light.cy"
          :r="12 * light.size"
          :fill="url('glow')"
          :style="lightStyle(light)"
        />
      </g>
      <circle
        v-for="light in GARLAND_LAYER.all"
        :key="`garland-${light.x}-${light.y}`"
        class="noodle-christmas-fairy"
        :cx="light.x"
        :cy="light.y"
        :r="2.4 * light.size"
        :fill="light.color"
        :style="lightStyle(light)"
      />

      <g>
        <g class="noodle-christmas-cat-tail">
          <path
            d="M645 32Q660 34 662 52Q663 68 656 80"
            stroke="#e8964a"
            stroke-width="4.2"
            stroke-linecap="round"
          />
          <path
            d="M658.6 70Q658 76 656 80"
            stroke="#c76f2c"
            stroke-width="4.2"
            stroke-linecap="round"
          />
        </g>
        <ellipse cx="632" cy="30" rx="16" ry="8.6" fill="#e8964a" />
        <path
          d="M628 22.6Q630 26 628.6 30M634 22Q636 26 634.6 30.4M640 23.6Q641.6 27 640.4 31"
          stroke="#c76f2c"
          stroke-width="1.4"
          stroke-linecap="round"
        />
        <ellipse cx="626" cy="37.6" rx="4.6" ry="2" fill="#f3b779" />
        <path
          d="M611.4 21.6L612.6 13.6L617.6 18.4ZM620.6 18.2L624.6 13.4L625.4 21.4Z"
          fill="#e8964a"
        />
        <path d="M612.6 19.6L613.2 15.8L615.6 18.2Z" fill="#f7b8a8" />
        <circle cx="618.4" cy="26" r="7.6" fill="#e8964a" />
        <path
          d="M613 26Q615 27.6 617 26M619.6 26Q621.6 27.6 623.6 26"
          stroke="#5a3519"
          stroke-width="0.7"
          stroke-linecap="round"
        />
        <path d="M617.6 28.6L619.2 28.6L618.4 29.6Z" fill="#e57d86" />
        <path
          d="M613.4 29.2H610M613.4 30.2L610.4 31.4M623.4 29.2H626.8M623.4 30.2L626.4 31.4"
          stroke="#fff"
          stroke-width="0.35"
          opacity="0.8"
        />
        <text x="630" y="14" class="font-mono" font-size="5" fill="#9aa6d8" opacity="0.8">z</text>
        <text x="635" y="8.6" class="font-mono" font-size="3.6" fill="#9aa6d8" opacity="0.6">
          z
        </text>
      </g>
    </svg>
    <div
      v-for="(pane, paneIndex) in SNOW_PANES"
      :key="`pane-${paneIndex}`"
      class="noodle-christmas-pane"
      :style="pane.style"
      aria-hidden="true"
    >
      <div
        v-for="layer in pane.layers"
        :key="layer.key"
        :class="`noodle-christmas-sway noodle-christmas-sway-${layer.key}`"
      >
        <svg
          :class="`noodle-christmas-snow noodle-christmas-snow-${layer.key}`"
          :viewBox="`0 0 ${GLASS.width} ${pane.height * 2}`"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path :d="layer.flakes" fill="#fff" :opacity="layer.opacity" />
          <path
            v-if="layer.glyphs"
            :d="layer.glyphs"
            stroke="#fff"
            stroke-width="1.1"
            stroke-linecap="round"
            opacity="0.8"
          />
        </svg>
      </div>
    </div>
  </div>
</template>

<style scoped>
.noodle-christmas {
  position: relative;
  aspect-ratio: 3 / 2;
  contain: layout paint;
}

.noodle-christmas-art {
  display: block;
  width: 100%;
  height: 100%;
}

.noodle-christmas-pane {
  position: absolute;
  overflow: hidden;
  pointer-events: none;
}

.noodle-christmas-sway {
  position: absolute;
  inset: 0;
}

.noodle-christmas-snow {
  position: absolute;
  top: -100%;
  left: 0;
  width: 100%;
  height: 200%;
}

.noodle-christmas-tint {
  fill: var(--c);
}

.noodle-christmas-glow {
  opacity: 0.55;
}

.noodle-christmas-star-glow {
  opacity: 0.8;
}

.noodle-christmas-shooting,
.noodle-christmas-poof,
.noodle-christmas-snowball,
.noodle-christmas-plop,
.noodle-christmas-parachute,
.noodle-christmas-sweat,
.noodle-christmas-pack,
.noodle-christmas-present-sparkle {
  opacity: 0;
}

.noodle-christmas-smoke,
.noodle-christmas-steam {
  opacity: 0.2;
}

.noodle-christmas-ginger {
  transform: translateY(40px);
}

.noodle-christmas-flap {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  transform: scaleY(0);
}

.noodle-christmas-present {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  transition: transform 0.2s ease-out;
}
.noodle-christmas-present-active {
  transform: translateY(-2px);
}

@media (prefers-reduced-motion: no-preference) {
  .noodle-christmas-snow {
    will-change: transform;
    animation: noodle-christmas-fall var(--fall) linear infinite;
  }
  .noodle-christmas-snow-far {
    --fall: 28s;
  }
  .noodle-christmas-snow-mid {
    --fall: 18s;
  }
  .noodle-christmas-snow-near {
    --fall: 11s;
  }

  .noodle-christmas-sway {
    will-change: transform;
    animation: noodle-christmas-sway var(--sway) ease-in-out infinite alternate;
  }
  .noodle-christmas-sway-far {
    --sway: 7s;
  }
  .noodle-christmas-sway-mid {
    --sway: 5s;
  }
  .noodle-christmas-sway-near {
    --sway: 4s;
  }

  .noodle-christmas-twinkle {
    animation: noodle-christmas-twinkle 3.8s steps(16) infinite alternate;
  }
  .noodle-christmas-twinkle-1 {
    animation-delay: -1.9s;
  }

  .noodle-christmas-star-glow {
    animation: noodle-christmas-star 4s steps(16) infinite alternate;
  }

  .noodle-christmas-shooting {
    animation: noodle-christmas-shooting 29s ease-out 9s infinite;
  }

  .noodle-christmas-sleigh {
    animation: noodle-christmas-sleigh 37s linear 3s infinite backwards;
  }
  .noodle-christmas-sleigh-wave {
    animation: noodle-christmas-sleigh-wave 3.7s ease-in-out 3s infinite;
  }
  .noodle-christmas-sleigh-tilt {
    transform-box: fill-box;
    transform-origin: center;
    animation: noodle-christmas-sleigh-tilt 3.7s ease-in-out 3s infinite;
  }

  .noodle-christmas-drop {
    animation: noodle-christmas-appear 0.01s linear 10.4s both;
  }
  .noodle-christmas-drop-x {
    animation: noodle-christmas-drop-x 3.6s ease-out 10.4s both;
  }
  .noodle-christmas-drop-y {
    animation: noodle-christmas-drop-y 3.6s 10.4s both;
  }
  .noodle-christmas-drop-swing {
    animation: noodle-christmas-drop-swing 3.6s ease-in-out 10.4s both;
  }
  .noodle-christmas-parachute {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: noodle-christmas-parachute 3.6s ease-out 10.4s both;
  }
  .noodle-christmas-plop {
    animation: noodle-christmas-plop 0.8s ease-out 13.5s both;
  }

  .noodle-christmas-smoke,
  .noodle-christmas-steam {
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    animation: noodle-christmas-smoke var(--rise, 6s) linear infinite;
  }
  .noodle-christmas-steam {
    --rise: 5s;
  }
  .noodle-christmas-smoke:nth-of-type(2),
  .noodle-christmas-steam:nth-of-type(2) {
    animation-delay: -2s;
  }
  .noodle-christmas-smoke:nth-of-type(3),
  .noodle-christmas-steam:nth-of-type(3) {
    animation-delay: -4s;
  }

  .noodle-christmas-poof {
    transform-box: fill-box;
    transform-origin: center;
  }
  .noodle-christmas-throw-short .noodle-christmas-snowball {
    animation: noodle-christmas-throw-x-short 17s linear var(--delay) infinite;
  }
  .noodle-christmas-throw-short .noodle-christmas-snowball-arc {
    animation: noodle-christmas-throw-y-short 17s var(--delay) infinite;
  }
  .noodle-christmas-throw-short .noodle-christmas-poof {
    animation: noodle-christmas-poof-short 17s ease-out var(--delay) infinite;
  }
  .noodle-christmas-throw-long .noodle-christmas-snowball {
    animation: noodle-christmas-throw-x-long 17s linear var(--delay) infinite;
  }
  .noodle-christmas-throw-long .noodle-christmas-snowball-arc {
    animation: noodle-christmas-throw-y-long 17s var(--delay) infinite;
  }
  .noodle-christmas-throw-long .noodle-christmas-poof {
    animation: noodle-christmas-poof-long 17s ease-out var(--delay) infinite;
  }
  .noodle-christmas-vendor {
    animation: noodle-christmas-vendor 17s ease-out infinite;
  }
  .noodle-christmas-vendor-hat {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: noodle-christmas-vendor-hat 17s ease-out infinite;
  }

  .noodle-christmas-snowman {
    transform-origin: 175px 410px;
    animation: noodle-christmas-snowman 23s ease-in infinite;
  }
  .noodle-christmas-dog {
    animation: noodle-christmas-dog-run 23s ease-in-out infinite;
  }
  .noodle-christmas-dog-turn {
    transform-box: fill-box;
    transform-origin: center;
    animation: noodle-christmas-dog-turn 23s steps(1, end) infinite;
  }
  .noodle-christmas-dog-hop {
    animation: noodle-christmas-dog-hop 23s ease-in-out infinite;
  }

  .noodle-christmas-sled {
    animation: noodle-christmas-tug 7s ease-in-out infinite;
  }
  .noodle-christmas-sweat {
    animation: noodle-christmas-sweat 7s ease-in infinite;
  }

  .noodle-christmas-flap {
    animation: noodle-christmas-flap 41s ease-out -18s infinite;
  }
  .noodle-christmas-ginger {
    animation: noodle-christmas-ginger 41s ease-out -18s infinite;
  }
  .noodle-christmas-ginger-wobble {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: noodle-christmas-ginger-wobble 41s ease-in-out -18s infinite;
  }
  .noodle-christmas-pack {
    transform-box: fill-box;
    transform-origin: center;
    animation: noodle-christmas-pack 41s ease-out -18s infinite;
  }

  .noodle-christmas-present-sparkle {
    transform-box: fill-box;
    transform-origin: center;
    animation: noodle-christmas-present-sparkle 13s ease-in-out var(--sparkle-delay) infinite;
  }
  .noodle-christmas-present-active {
    animation: noodle-christmas-present-hop 0.5s ease-out;
  }

  .noodle-christmas-robin {
    transform-origin: 522px 142px;
    animation: noodle-christmas-robin 6s ease-in-out infinite;
  }

  .noodle-christmas-cat-tail {
    transform-origin: 645px 32px;
    animation: noodle-christmas-cat-tail 3.6s steps(36) infinite alternate;
  }

  .noodle-christmas-bulb,
  .noodle-christmas-fairy {
    animation: noodle-christmas-on 0.6s ease-out var(--on) both;
  }
  .noodle-christmas-glow {
    animation: noodle-christmas-glow-on 0.6s ease-out var(--on) both;
  }
  .noodle-christmas-tint {
    animation: noodle-christmas-tint 20s steps(8) var(--phase) infinite;
  }
  .noodle-christmas-breathe {
    animation: noodle-christmas-breathe var(--breathe) steps(12) 5s infinite alternate;
  }
  .noodle-christmas-breathe-0 {
    --breathe: 2.8s;
  }
  .noodle-christmas-breathe-1 {
    --breathe: 3.4s;
  }
  .noodle-christmas-breathe-2 {
    --breathe: 4.1s;
  }
}

@keyframes noodle-christmas-fall {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(50%);
  }
}

@keyframes noodle-christmas-sway {
  from {
    transform: translateX(-1%);
  }
  to {
    transform: translateX(1%);
  }
}

@keyframes noodle-christmas-twinkle {
  from {
    opacity: 1;
  }
  to {
    opacity: 0.4;
  }
}

@keyframes noodle-christmas-star {
  from {
    opacity: 0.55;
  }
  to {
    opacity: 0.95;
  }
}

@keyframes noodle-christmas-shooting {
  0% {
    opacity: 0;
    transform: translateX(0);
  }
  0.5% {
    opacity: 1;
  }
  3% {
    opacity: 0;
    transform: translateX(-150px);
  }
  100% {
    opacity: 0;
    transform: translateX(-150px);
  }
}

@keyframes noodle-christmas-sleigh {
  0% {
    transform: translateX(140px);
  }
  46%,
  100% {
    transform: translateX(-580px);
  }
}

@keyframes noodle-christmas-sleigh-wave {
  0%,
  100% {
    transform: translateY(9px);
  }
  50% {
    transform: translateY(-9px);
  }
}

@keyframes noodle-christmas-sleigh-tilt {
  0%,
  50%,
  100% {
    transform: rotate(0);
  }
  25% {
    transform: rotate(5deg);
  }
  75% {
    transform: rotate(-5deg);
  }
}

@keyframes noodle-christmas-appear {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes noodle-christmas-drop-x {
  0% {
    transform: translateX(var(--drop-dx));
  }
  88%,
  100% {
    transform: translateX(0);
  }
}

@keyframes noodle-christmas-drop-y {
  0% {
    transform: translateY(var(--drop-dy));
    animation-timing-function: ease-out;
  }
  9% {
    transform: translateY(calc(var(--drop-dy) - 34px));
    animation-timing-function: ease-in;
  }
  15% {
    transform: translateY(calc(var(--drop-dy) - 24px));
    animation-timing-function: ease-out;
  }
  20% {
    transform: translateY(calc(var(--drop-dy) - 27px));
    animation-timing-function: linear;
  }
  88% {
    transform: translateY(0);
    animation-timing-function: ease-out;
  }
  93% {
    transform: translateY(-1.5px);
    animation-timing-function: ease-in;
  }
  100% {
    transform: translateY(0);
  }
}

@keyframes noodle-christmas-drop-swing {
  0% {
    transform: rotate(0);
  }
  9% {
    transform: rotate(-6deg);
  }
  15% {
    transform: rotate(2.5deg);
  }
  38% {
    transform: rotate(-2deg);
  }
  62% {
    transform: rotate(1.5deg);
  }
  88%,
  100% {
    transform: rotate(0);
  }
}

@keyframes noodle-christmas-parachute {
  0%,
  8% {
    opacity: 0;
    transform: scale(0.2, 0.3);
  }
  12% {
    opacity: 1;
    transform: scale(1.05, 1.03);
  }
  15%,
  88% {
    opacity: 1;
    transform: scale(1, 1);
  }
  94% {
    opacity: 1;
    transform: translate(9px, 8px) rotate(50deg) scale(1, 0.45);
  }
  100% {
    opacity: 0;
    transform: translate(14px, 14px) rotate(75deg) scale(1, 0.15);
  }
}

@keyframes noodle-christmas-plop {
  from {
    opacity: 1;
    transform: translateY(0) scale(0.5);
  }
  to {
    opacity: 0;
    transform: translateY(-3px) scale(1.4);
  }
}

@keyframes noodle-christmas-smoke {
  0% {
    opacity: 0;
    transform: translate(0, 0) scale(0.6);
  }
  15% {
    opacity: 0.55;
  }
  100% {
    opacity: 0;
    transform: translate(-8px, -30px) scale(2);
  }
}

@keyframes noodle-christmas-throw-x-short {
  0% {
    opacity: 1;
    transform: translateX(0);
  }
  6% {
    opacity: 1;
    transform: translateX(var(--dx));
  }
  6.1%,
  100% {
    opacity: 0;
    transform: translateX(var(--dx));
  }
}

@keyframes noodle-christmas-throw-y-short {
  0% {
    transform: translateY(0);
    animation-timing-function: ease-out;
  }
  3% {
    transform: translateY(var(--apex));
    animation-timing-function: ease-in;
  }
  6%,
  100% {
    transform: translateY(var(--dy));
  }
}

@keyframes noodle-christmas-poof-short {
  0%,
  5.9% {
    opacity: 0;
    transform: scale(0.4);
  }
  6.4% {
    opacity: 1;
  }
  11%,
  100% {
    opacity: 0;
    transform: scale(1.7);
  }
}

@keyframes noodle-christmas-throw-x-long {
  0% {
    opacity: 1;
    transform: translateX(0);
  }
  10% {
    opacity: 1;
    transform: translateX(var(--dx));
  }
  10.1%,
  100% {
    opacity: 0;
    transform: translateX(var(--dx));
  }
}

@keyframes noodle-christmas-throw-y-long {
  0% {
    transform: translateY(0);
    animation-timing-function: ease-out;
  }
  6% {
    transform: translateY(var(--apex));
    animation-timing-function: ease-in;
  }
  10%,
  100% {
    transform: translateY(var(--dy));
  }
}

@keyframes noodle-christmas-poof-long {
  0%,
  9.9% {
    opacity: 0;
    transform: scale(0.4);
  }
  10.4% {
    opacity: 1;
  }
  15%,
  100% {
    opacity: 0;
    transform: scale(1.8);
  }
}

@keyframes noodle-christmas-vendor {
  0%,
  87.9%,
  96%,
  100% {
    transform: translate(0, 0);
  }
  88.6% {
    transform: translate(1.4px, 1.6px);
  }
  91% {
    transform: translate(0.6px, 0.8px);
  }
}

@keyframes noodle-christmas-vendor-hat {
  0%,
  87.9%,
  95%,
  100% {
    transform: translateY(0) rotate(0);
  }
  89.4% {
    transform: translateY(-4px) rotate(-14deg);
  }
  92% {
    transform: translateY(-0.6px) rotate(6deg);
  }
}

@keyframes noodle-christmas-snowman {
  0%,
  22% {
    transform: rotate(0);
  }
  23% {
    transform: rotate(-10deg);
  }
  25.6% {
    transform: rotate(-86deg);
    animation-timing-function: ease-out;
  }
  27% {
    transform: rotate(-79deg);
  }
  28%,
  55% {
    transform: rotate(-82deg);
    animation-timing-function: ease-in-out;
  }
  59% {
    transform: rotate(6deg);
    animation-timing-function: ease-in-out;
  }
  61.5% {
    transform: rotate(-3deg);
  }
  63.5% {
    transform: rotate(1deg);
  }
  65%,
  100% {
    transform: rotate(0);
  }
}

@keyframes noodle-christmas-dog-run {
  0%,
  8% {
    transform: translateX(0);
  }
  16% {
    transform: translateX(78px);
  }
  17% {
    transform: translateX(80px);
  }
  22% {
    transform: translateX(58px);
  }
  24.4%,
  50% {
    transform: translateX(64px);
  }
  54% {
    transform: translateX(52px);
  }
  55% {
    transform: translateX(49px);
  }
  56% {
    transform: translateX(53px);
  }
  57% {
    transform: translateX(48.5px);
  }
  58.5%,
  70% {
    transform: translateX(52px);
  }
  84%,
  100% {
    transform: translateX(0);
  }
}

@keyframes noodle-christmas-dog-turn {
  0% {
    transform: scaleX(1);
  }
  16.6% {
    transform: scaleX(-1);
  }
  84%,
  100% {
    transform: scaleX(1);
  }
}

@keyframes noodle-christmas-dog-hop {
  0% {
    transform: translateY(0);
  }
  8% {
    transform: translateY(0px);
  }
  8.9% {
    transform: translateY(-1.3px);
  }
  9.8% {
    transform: translateY(0px);
  }
  10.7% {
    transform: translateY(-1.3px);
  }
  11.6% {
    transform: translateY(0px);
  }
  12.5% {
    transform: translateY(-1.3px);
  }
  13.4% {
    transform: translateY(0px);
  }
  14.3% {
    transform: translateY(-1.3px);
  }
  15.2% {
    transform: translateY(0px);
  }
  16.1% {
    transform: translateY(-1.3px);
  }
  17% {
    transform: translateY(0px);
  }
  17.9% {
    transform: translateY(-1.3px);
  }
  18.8% {
    transform: translateY(0px);
  }
  19.7% {
    transform: translateY(-1.3px);
  }
  20.6% {
    transform: translateY(0px);
  }
  21.5% {
    transform: translateY(-1.3px);
  }
  22.4% {
    transform: translateY(0px);
  }
  23.3% {
    transform: translateY(-1.3px);
  }
  24.2% {
    transform: translateY(0px);
  }
  24.4% {
    transform: translateY(0px);
  }
  64% {
    transform: translateY(0px);
  }
  64.9% {
    transform: translateY(-1.3px);
  }
  65.8% {
    transform: translateY(0px);
  }
  66.7% {
    transform: translateY(-1.3px);
  }
  67.6% {
    transform: translateY(0px);
  }
  68.4% {
    transform: translateY(0px);
  }
  70% {
    transform: translateY(0px);
  }
  70.9% {
    transform: translateY(-1.3px);
  }
  71.8% {
    transform: translateY(0px);
  }
  72.7% {
    transform: translateY(-1.3px);
  }
  73.6% {
    transform: translateY(0px);
  }
  74.5% {
    transform: translateY(-1.3px);
  }
  75.4% {
    transform: translateY(0px);
  }
  76.3% {
    transform: translateY(-1.3px);
  }
  77.2% {
    transform: translateY(0px);
  }
  78.1% {
    transform: translateY(-1.3px);
  }
  79% {
    transform: translateY(0px);
  }
  79.9% {
    transform: translateY(-1.3px);
  }
  80.8% {
    transform: translateY(0px);
  }
  81.7% {
    transform: translateY(-1.3px);
  }
  82.6% {
    transform: translateY(0px);
  }
  83.5% {
    transform: translateY(-1.3px);
  }
  84% {
    transform: translateY(0px);
  }
  100% {
    transform: translateY(0);
  }
}

@keyframes noodle-christmas-tug {
  0%,
  100% {
    transform: translateX(0);
  }
  12% {
    transform: translateX(-2.4px);
  }
  20% {
    transform: translateX(-2.8px);
  }
  46% {
    transform: translateX(0.4px);
  }
  52% {
    transform: translateX(0);
  }
}

@keyframes noodle-christmas-sweat {
  0%,
  50% {
    opacity: 0;
    transform: translate(0, 0);
  }
  58% {
    opacity: 1;
  }
  80%,
  100% {
    opacity: 0;
    transform: translate(1.4px, 7px);
  }
}

@keyframes noodle-christmas-flap {
  0%,
  88.5% {
    transform: scaleY(0);
  }
  89.4% {
    transform: scaleY(1.15);
  }
  90.2%,
  97.2% {
    transform: scaleY(1);
  }
  98.6%,
  100% {
    transform: scaleY(0);
  }
}

@keyframes noodle-christmas-ginger {
  0%,
  89.2% {
    transform: translateY(40px);
  }
  90.3% {
    transform: translateY(-5px);
  }
  91% {
    transform: translateY(1.5px);
  }
  91.6%,
  96.8% {
    transform: translateY(0);
    animation-timing-function: ease-in;
  }
  98.2%,
  100% {
    transform: translateY(40px);
  }
}

@keyframes noodle-christmas-ginger-wobble {
  0%,
  90.3% {
    transform: rotate(0);
  }
  91.2% {
    transform: rotate(-12deg);
  }
  92.2% {
    transform: rotate(9deg);
  }
  93.2% {
    transform: rotate(-5deg);
  }
  94.2% {
    transform: rotate(3deg);
  }
  95.2%,
  100% {
    transform: rotate(0);
  }
}

@keyframes noodle-christmas-pack {
  0%,
  89.8% {
    opacity: 0;
    transform: translate(0, 0) rotate(0);
  }
  90.4% {
    opacity: 1;
  }
  93.4% {
    opacity: 1;
    transform: translate(var(--tx), var(--ty)) rotate(var(--rot));
  }
  95%,
  100% {
    opacity: 0;
    transform: translate(var(--tx), calc(var(--ty) + 8px)) rotate(var(--rot));
  }
}

@keyframes noodle-christmas-present-sparkle {
  0%,
  86%,
  100% {
    opacity: 0;
    transform: scale(0.3) rotate(0);
  }
  91% {
    opacity: 1;
    transform: scale(1) rotate(45deg);
  }
}

@keyframes noodle-christmas-present-hop {
  0% {
    transform: translateY(0);
  }
  45% {
    transform: translateY(-4px);
  }
  100% {
    transform: translateY(-2px);
  }
}

@keyframes noodle-christmas-robin {
  0%,
  70%,
  100% {
    transform: rotate(0);
  }
  76% {
    transform: rotate(-16deg);
  }
  84% {
    transform: rotate(8deg);
  }
  90% {
    transform: rotate(0);
  }
}

@keyframes noodle-christmas-cat-tail {
  from {
    transform: rotate(-5deg);
  }
  to {
    transform: rotate(7deg);
  }
}

@keyframes noodle-christmas-on {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes noodle-christmas-glow-on {
  from {
    opacity: 0;
  }
  to {
    opacity: 0.55;
  }
}

@keyframes noodle-christmas-tint {
  0%,
  100% {
    fill: #ff5f57;
  }
  20% {
    fill: #ffc94d;
  }
  40% {
    fill: #6fdc8c;
  }
  60% {
    fill: #6cb8ff;
  }
  80% {
    fill: #ff8fd0;
  }
}

@keyframes noodle-christmas-breathe {
  from {
    opacity: 1;
  }
  to {
    opacity: 0.45;
  }
}
</style>
