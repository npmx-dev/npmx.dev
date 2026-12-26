export const BRAND_THEME_IDS = [
  'catppuccin',
  'rose-pine',
  'dracula',
  'nord',
  'tokyo-night',
  'gruvbox',
  'solarized',
  'everforest',
  'kanagawa',
  'astro',
  'next',
] as const

export type PaletteThemeId = (typeof BRAND_THEME_IDS)[number]

// Accents match the colors of the projects on the landing page
export const TINT_THEMES = {
  analog: { accent: 'oklch(0.5205 0.2035 21.88)' },
  angular: { accent: 'oklch(0.626 0.2663 310.4)' },
  nitro: { accent: 'oklch(70.4% 0.191 22.216)' },
  nuxt: { accent: 'oklch(0.7862 0.192 155.63)' },
  react: { accent: 'oklch(0.832 0.1167 218.69)' },
  solid: { accent: 'oklch(0.4237 0.0857 255.45)' },
  storybook: { accent: 'oklch(67.88% 0.2222 5.18)' },
  svelte: { accent: 'oklch(0.6917 0.1865 35.04)' },
  tailwindcss: { accent: 'oklch(0.715 0.143 215.221)' },
  tanstack: { accent: 'oklch(60.9% .126 221.723)' },
  typescript: { accent: 'oklch(0.5671 0.1399 253.3)' },
  vite: { accent: 'oklch(0.7484 0.1439 294.03)' },
  vitest: { accent: 'oklch(0.8751 0.2422 148.74)' },
  vue: { accent: 'oklch(0.7025 0.132 160.37)' },
} as const satisfies Record<string, { accent: string }>

export type TintThemeId = keyof typeof TINT_THEMES

export type BrandThemeId = PaletteThemeId | TintThemeId

const TINT_THEME_IDS = Object.keys(TINT_THEMES) as TintThemeId[]

const TINT = { dark: 0.07, light: 0.05 }

// The neutral surfaces from main.css that a tint is mixed into
const TINT_BASES = {
  dark: {
    '--bg': 'oklch(0.171 0 0)',
    '--bg-subtle': 'oklch(0.198 0 0)',
    '--bg-muted': 'oklch(0.236 0 0)',
    '--bg-elevated': 'oklch(0.266 0 0)',
  },
  light: {
    '--bg': 'oklch(1 0 0)',
    '--bg-subtle': 'oklch(0.979 0.001 286.375)',
    '--bg-muted': 'oklch(0.955 0.001 286.76)',
    '--bg-elevated': 'oklch(0.94 0.002 287.29)',
  },
} as const

const TINT_CONTRAST_BASES = { dark: '#101010', light: '#ffffff' } as const

type Mode = 'dark' | 'light'

interface BrandPalette {
  bg: string
  bgSubtle?: string
  bgMuted: string
  bgElevated?: string
  fg: string
  fgMuted?: string
  fgSubtle?: string
  border?: string
  accent: string
  syntax: { fn: string; str: string; kw: string; comment: string }
}

interface BrandTheme {
  /** Name tokens that make a package, user or org belong to this theme */
  keywords: string[]
  dark: BrandPalette
  light: BrandPalette
}

export const BRAND_THEMES = {
  'catppuccin': {
    keywords: ['catppuccin'],
    // Mocha and Latte
    dark: {
      bg: '#1e1e2e',
      bgMuted: '#313244',
      bgElevated: '#45475a',
      fg: '#cdd6f4',
      fgMuted: '#bac2de',
      fgSubtle: '#a6adc8',
      accent: '#cba6f7',
      syntax: { fn: '#89b4fa', str: '#a6e3a1', kw: '#cba6f7', comment: '#6c7086' },
    },
    light: {
      bg: '#eff1f5',
      bgSubtle: '#e6e9ef',
      bgMuted: '#dce0e8',
      bgElevated: '#ccd0da',
      border: '#bcc0cc',
      fg: '#4c4f69',
      fgMuted: '#5c5f77',
      fgSubtle: '#6c6f85',
      accent: '#8839ef',
      syntax: { fn: '#1e66f5', str: '#40a02b', kw: '#8839ef', comment: '#9ca0b0' },
    },
  },
  'rose-pine': {
    keywords: ['rose-pine', 'rosepine'],
    // Main and Dawn
    dark: {
      bg: '#191724',
      bgSubtle: '#1f1d2e',
      bgMuted: '#26233a',
      bgElevated: '#403d52',
      fg: '#e0def4',
      fgMuted: '#908caa',
      fgSubtle: '#6e6a86',
      accent: '#9ccfd8',
      syntax: { fn: '#ebbcba', str: '#f6c177', kw: '#eb6f92', comment: '#6e6a86' },
    },
    light: {
      bg: '#faf4ed',
      bgSubtle: '#f4ede8',
      bgMuted: '#f2e9e1',
      bgElevated: '#dfdad9',
      border: '#cecacd',
      fg: '#575279',
      fgMuted: '#797593',
      fgSubtle: '#9893a5',
      accent: '#286983',
      syntax: { fn: '#907aa9', str: '#ea9d34', kw: '#b4637a', comment: '#9893a5' },
    },
  },
  'dracula': {
    keywords: ['dracula'],
    // Dracula and Alucard
    dark: {
      bg: '#282a36',
      bgMuted: '#44475a',
      fg: '#f8f8f2',
      accent: '#bd93f9',
      syntax: { fn: '#50fa7b', str: '#f1fa8c', kw: '#ff79c6', comment: '#6272a4' },
    },
    light: {
      bg: '#fffbeb',
      bgMuted: '#cfcfde',
      fg: '#1f1f1f',
      accent: '#644ac9',
      syntax: { fn: '#14710a', str: '#846e15', kw: '#a3144d', comment: '#6c664b' },
    },
  },
  'nord': {
    keywords: ['nord'],
    // Polar Night and Snow Storm
    dark: {
      bg: '#2e3440',
      bgMuted: '#3b4252',
      bgElevated: '#434c5e',
      fg: '#eceff4',
      fgMuted: '#e5e9f0',
      fgSubtle: '#d8dee9',
      accent: '#88c0d0',
      syntax: { fn: '#88c0d0', str: '#a3be8c', kw: '#81a1c1', comment: '#616e88' },
    },
    light: {
      bg: '#eceff4',
      bgSubtle: '#e5e9f0',
      bgMuted: '#d8dee9',
      fg: '#2e3440',
      fgMuted: '#3b4252',
      fgSubtle: '#4c566a',
      accent: '#5e81ac',
      syntax: { fn: '#5e81ac', str: '#a3be8c', kw: '#81a1c1', comment: '#7b88a1' },
    },
  },
  'tokyo-night': {
    keywords: ['tokyo-night', 'tokyonight'],
    // Night and Day
    dark: {
      bg: '#1a1b26',
      bgMuted: '#292e42',
      bgElevated: '#3b4261',
      fg: '#c0caf5',
      fgMuted: '#a9b1d6',
      fgSubtle: '#9aa5ce',
      accent: '#7aa2f7',
      syntax: { fn: '#7aa2f7', str: '#9ece6a', kw: '#bb9af7', comment: '#565f89' },
    },
    light: {
      bg: '#e1e2e7',
      bgMuted: '#d0d5e3',
      bgElevated: '#c4c8da',
      border: '#b4b5b9',
      fg: '#3760bf',
      accent: '#2e7de9',
      syntax: { fn: '#2e7de9', str: '#587539', kw: '#9854f1', comment: '#848cb5' },
    },
  },
  'gruvbox': {
    keywords: ['gruvbox'],
    dark: {
      bg: '#282828',
      bgSubtle: '#32302f',
      bgMuted: '#3c3836',
      bgElevated: '#504945',
      fg: '#ebdbb2',
      fgMuted: '#d5c4a1',
      fgSubtle: '#bdae93',
      accent: '#fe8019',
      syntax: { fn: '#b8bb26', str: '#8ec07c', kw: '#fb4934', comment: '#928374' },
    },
    light: {
      bg: '#fbf1c7',
      bgSubtle: '#f2e5bc',
      bgMuted: '#ebdbb2',
      bgElevated: '#d5c4a1',
      border: '#bdae93',
      fg: '#3c3836',
      fgMuted: '#504945',
      fgSubtle: '#665c54',
      accent: '#af3a03',
      syntax: { fn: '#79740e', str: '#427b58', kw: '#9d0006', comment: '#928374' },
    },
  },
  'solarized': {
    keywords: ['solarized'],
    dark: {
      bg: '#002b36',
      bgMuted: '#073642',
      fg: '#93a1a1',
      fgMuted: '#839496',
      fgSubtle: '#657b83',
      accent: '#268bd2',
      syntax: { fn: '#268bd2', str: '#2aa198', kw: '#859900', comment: '#586e75' },
    },
    light: {
      bg: '#fdf6e3',
      bgMuted: '#eee8d5',
      fg: '#073642',
      fgMuted: '#586e75',
      fgSubtle: '#657b83',
      accent: '#268bd2',
      syntax: { fn: '#268bd2', str: '#2aa198', kw: '#859900', comment: '#93a1a1' },
    },
  },
  'everforest': {
    keywords: ['everforest'],
    dark: {
      bg: '#2d353b',
      bgSubtle: '#343f44',
      bgMuted: '#3d484d',
      bgElevated: '#475258',
      fg: '#d3c6aa',
      fgMuted: '#9da9a0',
      fgSubtle: '#859289',
      accent: '#a7c080',
      syntax: { fn: '#a7c080', str: '#83c092', kw: '#e67e80', comment: '#859289' },
    },
    light: {
      bg: '#fdf6e3',
      bgSubtle: '#f4f0d9',
      bgMuted: '#efebd4',
      bgElevated: '#e6e2cc',
      border: '#d3cfb9',
      fg: '#5c6a72',
      fgMuted: '#708089',
      fgSubtle: '#829181',
      accent: '#8da101',
      syntax: { fn: '#8da101', str: '#35a77c', kw: '#f85552', comment: '#a6b0a0' },
    },
  },
  'kanagawa': {
    keywords: ['kanagawa'],
    // Wave and Lotus
    dark: {
      bg: '#1f1f28',
      bgMuted: '#2a2a37',
      bgElevated: '#363646',
      fg: '#dcd7ba',
      fgMuted: '#c8c093',
      accent: '#7e9cd8',
      syntax: { fn: '#7e9cd8', str: '#98bb6c', kw: '#957fb8', comment: '#727169' },
    },
    light: {
      bg: '#f2ecbc',
      bgMuted: '#e5ddb0',
      bgElevated: '#dcd5ac',
      fg: '#545464',
      accent: '#4d699b',
      syntax: { fn: '#4d699b', str: '#6f894e', kw: '#624c83', comment: '#8a8980' },
    },
  },
  'astro': {
    keywords: [],
    // Deep space
    dark: {
      bg: '#0a0817',
      bgSubtle: '#100d24',
      bgMuted: '#181433',
      bgElevated: '#231d47',
      border: '#2c2558',
      fg: '#ece8ff',
      fgSubtle: '#bdb7e6',
      accent: 'oklch(0.5295 0.2434 270.23)',
      syntax: { fn: '#a78bfa', str: '#7dd3fc', kw: '#f472b6', comment: '#6b6a99' },
    },
    light: {
      bg: '#f7f5ff',
      bgSubtle: '#f0ecff',
      bgMuted: '#e7e1fb',
      bgElevated: '#dcd4f6',
      border: '#cfc5f0',
      fg: '#1a1433',
      accent: 'oklch(0.5295 0.2434 270.23)',
      syntax: { fn: '#6d28d9', str: '#0369a1', kw: '#be185d', comment: '#8b84b3' },
    },
  },
  'next': {
    keywords: [],
    dark: {
      bg: '#000000',
      bgSubtle: '#0a0a0a',
      bgMuted: '#111111',
      bgElevated: '#1a1a1a',
      border: '#262626',
      fg: '#ededed',
      fgMuted: '#a1a1a1',
      fgSubtle: '#8f8f8f',
      accent: 'oklch(71.7% .1648 250.794)',
      syntax: { fn: '#52a8ff', str: '#62c073', kw: '#ff6166', comment: '#8f8f8f' },
    },
    light: {
      bg: '#ffffff',
      bgSubtle: '#fafafa',
      bgMuted: '#f2f2f2',
      bgElevated: '#ebebeb',
      border: '#e0e0e0',
      fg: '#171717',
      fgMuted: '#4d4d4d',
      fgSubtle: '#666666',
      accent: 'oklch(71.7% .1648 250.794)',
      syntax: { fn: '#0070f3', str: '#107d32', kw: '#cb2a2f', comment: '#6b6b6b' },
    },
  },
} as const satisfies Record<PaletteThemeId, BrandTheme>

const OKLCH_RE = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*\)$/

function srgbChannel(value: number): number {
  const encoded =
    value <= 0.0031308 ? 12.92 * value : 1.055 * Math.max(value, 0) ** (1 / 2.4) - 0.055
  return Math.round(Math.min(Math.max(encoded, 0), 1) * 255)
}

/** Converts `oklch()` colors to hex, since contrast math runs on hex. Hex stays as is. */
export function toHexColor(color: string): string {
  const match = OKLCH_RE.exec(color)
  if (!match) return color

  const lightness = Number(match[1]) / (match[2] ? 100 : 1)
  const chroma = Number(match[3])
  const hue = (Number(match[4]) * Math.PI) / 180
  const a = chroma * Math.cos(hue)
  const b = chroma * Math.sin(hue)

  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3

  return toHex([
    srgbChannel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    srgbChannel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    srgbChannel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ])
}

function toRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function toHex(rgb: number[]): string {
  return `#${rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}

/** Mixes `amount` (0 to 1) of `b` into `a` in sRGB. */
export function mixColors(a: string, b: string, amount: number): string {
  const [ar, ag, ab] = toRgb(a)
  const [br, bg, bb] = toRgb(b)
  return toHex([ar + (br - ar) * amount, ag + (bg - ag) * amount, ab + (bb - ab) * amount])
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map(c => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** Moves `color` towards `target` until it reaches `min` contrast against `bg`. */
export function ensureContrast(color: string, bg: string, target: string, min: number): string {
  let result = color
  for (let step = 1; contrastRatio(result, bg) < min && step <= 20; step++) {
    result = mixColors(color, target, step * 0.05)
  }
  return result
}

export function resolveBrandPalette(id: PaletteThemeId, mode: Mode): Record<string, string> {
  const palette: BrandPalette = BRAND_THEMES[id][mode]
  const { bg, bgMuted, fg } = palette
  const readable = (color: string, min = 4.5) => ensureContrast(color, bg, fg, min)

  const bgElevated = palette.bgElevated ?? mixColors(bgMuted, fg, 0.12)
  const border = palette.border ?? bgElevated
  // Faint text has to stay readable where the brand light is brightest
  const lights = resolveBrandLight(id, mode)
  const lit = (color: string, light: string) => mixColors(color, light, BRAND_GLOW[mode])
  const extreme = mode === 'dark' ? '#ffffff' : '#000000'
  const readableLit = (color: string) => {
    let result = color
    for (let step = 1; step <= 20; step++) {
      if (lights.every(light => contrastRatio(lit(result, light), lit(bg, light)) >= 4.5)) break
      result = mixColors(color, extreme, step * 0.05)
    }
    return result
  }
  const fgMuted = readableLit(readable(palette.fgMuted ?? mixColors(fg, bg, 0.15)))
  const fgSubtle = readableLit(readable(palette.fgSubtle ?? mixColors(fg, bg, 0.3)))
  const accent = readable(toHexColor(palette.accent))

  return {
    '--bg': bg,
    '--bg-subtle': palette.bgSubtle ?? mixColors(bg, bgMuted, 0.5),
    '--bg-muted': bgMuted,
    '--bg-elevated': bgElevated,
    '--fg': readableLit(fg),
    '--fg-muted': fgMuted,
    '--fg-subtle': fgSubtle,
    '--border': border,
    '--border-subtle': mixColors(border, bg, 0.5),
    '--border-hover': mixColors(border, fg, 0.3),
    '--border-elevated': mixColors(border, fg, 0.2),
    '--accent': `var(--accent-color, ${accent})`,
    '--accent-muted': `var(--accent-color, ${fgMuted})`,
    '--syntax-fn': readable(palette.syntax.fn),
    '--syntax-str': readable(palette.syntax.str),
    '--syntax-kw': readable(palette.syntax.kw),
    '--syntax-comment': readable(palette.syntax.comment, 3.5),
  }
}

function resolveTint(id: TintThemeId, mode: Mode): Record<string, string> {
  const accent = toHexColor(TINT_THEMES[id].accent)
  const readable = ensureContrast(
    accent,
    TINT_CONTRAST_BASES[mode],
    mode === 'dark' ? '#ffffff' : '#000000',
    4.5,
  )
  // Dark accents would only dim a dark page, so tint with the readable one there
  const tintColor = mode === 'dark' ? readable : accent

  const surfaces = Object.entries(TINT_BASES[mode]).map(([property, base]) => [
    property,
    `color-mix(in oklch, ${base}, ${tintColor} ${TINT[mode] * 100}%)`,
  ])

  return {
    ...Object.fromEntries(surfaces),
    '--accent': `var(--accent-color, ${readable})`,
  }
}

function isTintTheme(id: BrandThemeId): id is TintThemeId {
  return id in TINT_THEMES
}

type Light = readonly [string, string, string]

// Brand colors of the light along the top of the page, per color mode where they differ
const BRAND_LIGHTS: Record<BrandThemeId, Light | Record<Mode, Light>> = {
  'catppuccin': {
    dark: ['#cba6f7', '#f5c2e7', '#89b4fa'],
    light: ['#8839ef', '#ea76cb', '#1e66f5'],
  },
  'rose-pine': {
    dark: ['#c4a7e7', '#ebbcba', '#9ccfd8'],
    light: ['#907aa9', '#d7827e', '#56949f'],
  },
  'dracula': {
    dark: ['#bd93f9', '#ff79c6', '#8be9fd'],
    light: ['#644ac9', '#a3144d', '#036a96'],
  },
  'nord': {
    dark: ['#88c0d0', '#81a1c1', '#b48ead'],
    light: ['#5e81ac', '#88c0d0', '#b48ead'],
  },
  'tokyo-night': {
    dark: ['#7aa2f7', '#bb9af7', '#7dcfff'],
    light: ['#2e7de9', '#9854f1', '#007197'],
  },
  'gruvbox': {
    dark: ['#fe8019', '#fabd2f', '#b8bb26'],
    light: ['#af3a03', '#b57614', '#79740e'],
  },
  'solarized': ['#268bd2', '#2aa198', '#b58900'],
  'everforest': {
    dark: ['#a7c080', '#83c092', '#dbbc7f'],
    light: ['#8da101', '#35a77c', '#dfa000'],
  },
  'kanagawa': {
    dark: ['#7e9cd8', '#957fb8', '#e6c384'],
    light: ['#4d699b', '#624c83', '#77713f'],
  },
  'astro': ['#3245ff', '#bc52ee', '#7a5cff'],
  'next': {
    dark: ['#ffffff', '#ffffff', '#ffffff'],
    light: ['#a1a1a1', '#a1a1a1', '#a1a1a1'],
  },
  'analog': ['#dd0031', '#ff6b3d', '#c2185b'],
  'angular': ['#f0060b', '#cc26d5', '#7702ff'],
  'nitro': ['#ff6467', '#ff2a76', '#ff9d5c'],
  'nuxt': ['#00dc82', '#36e4da', '#0047e1'],
  'react': ['#58c4dc', '#087ea4', '#149eca'],
  'solid': ['#76b3e1', '#446b9e', '#2c4f7c'],
  'storybook': ['#ff4785', '#1ea7fd', '#ffae00'],
  'svelte': ['#ff3e00', '#ff7a45', '#d8001e'],
  'tailwindcss': ['#38bdf8', '#06b6d4', '#818cf8'],
  'tanstack': ['#06b6d4', '#10b981', '#eab308'],
  'typescript': ['#3178c6', '#4fa3ff', '#235a97'],
  'vite': ['#646cff', '#bd34fe', '#ffbd2e'],
  'vitest': ['#6da13f', '#fcc72b', '#9ae65c'],
  'vue': ['#42b883', '#42d392', '#647eff'],
}

/** Strength of the brand light where it is brightest, matching `--brand-glow` in main.css. */
export const BRAND_GLOW = { dark: 0.16, light: 0.12 } as const

export function resolveBrandLight(id: BrandThemeId, mode: Mode): Light {
  const light = BRAND_LIGHTS[id]
  return 'dark' in light ? light[mode] : light
}

/** CSS applying the theme of `id` in both color modes. */
export function brandThemeCss(id: BrandThemeId): string {
  return (['dark', 'light'] as const)
    .map(mode => {
      const palette = isTintTheme(id) ? resolveTint(id, mode) : resolveBrandPalette(id, mode)
      const declarations = Object.entries(palette)
        .map(([property, value]) => `${property}:${value}`)
        .join(';')
      const light = resolveBrandLight(id, mode)
        .map((color, index) => `;--brand-${index + 1}:${color}`)
        .join('')
      // html:root outranks the background and foreground theme selectors in main.css
      return `html:root[data-brand='${id}'][data-theme='${mode}']{${declarations}${light}}`
    })
    .join('')
}

const THEME_KEYWORD_RE = /theme|colou?r-?scheme|palette/i

/** Accounts and packages that are known to belong to a theme, matched exactly. */
const BRAND_IDENTITIES: Record<
  BrandThemeId,
  { githubOwners?: string[]; owners?: string[]; packages?: string[] }
> = {
  'catppuccin': { githubOwners: ['catppuccin'], owners: ['catppuccin'] },
  'dracula': { githubOwners: ['dracula'], owners: ['dracula'], packages: ['dracula-theme'] },
  'everforest': {},
  'gruvbox': {},
  'kanagawa': {},
  'nord': { githubOwners: ['nordtheme'], owners: ['nordtheme'], packages: ['nord'] },
  'rose-pine': { githubOwners: ['rose-pine'], owners: ['rose-pine'] },
  'solarized': {},
  'tokyo-night': { githubOwners: ['tokyo-night'], owners: ['tokyo-night'] },
  'analog': { owners: ['analogjs'] },
  'angular': { owners: ['angular'], packages: ['angular'] },
  'astro': { owners: ['astrojs'], packages: ['astro'] },
  'next': { owners: ['next'], packages: ['next'] },
  'nitro': { owners: ['nitrojs'], packages: ['nitro', 'nitropack'] },
  'nuxt': { owners: ['nuxt', 'nuxtjs'], packages: ['nuxt', 'nuxi'] },
  'react': { owners: ['reactjs'], packages: ['react', 'react-dom', 'react-native'] },
  'solid': { owners: ['solidjs'], packages: ['solid-js'] },
  'storybook': { owners: ['storybook'], packages: ['storybook'] },
  'svelte': { owners: ['sveltejs'], packages: ['svelte'] },
  'tailwindcss': { owners: ['tailwindcss'], packages: ['tailwindcss'] },
  'tanstack': { owners: ['tanstack'] },
  'typescript': { packages: ['typescript'] },
  'vite': { owners: ['vitejs'], packages: ['vite'] },
  'vitest': { owners: ['vitest'], packages: ['vitest'] },
  'vue': { owners: ['vue', 'vuejs'], packages: ['vue', 'vue-router'] },
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/^[@~]/, '')
}

/**
 * Finds the theme that a package or its owner is known to be. This needs no metadata,
 * so it is safe to use during server rendering of any route. `owner` is a user or org
 * name; the scope of a scoped package counts as its owner.
 */
export function findBrandTheme(options: {
  owner?: string | null
  packageName?: string | null
}): BrandThemeId | null {
  const packageName = options.packageName?.toLowerCase() ?? ''
  const scope = packageName.startsWith('@') ? packageName.slice(1).split('/')[0] : null
  const owners = [options.owner?.toLowerCase().replace(/^[@~]/, ''), scope]

  return (
    [...BRAND_THEME_IDS, ...TINT_THEME_IDS].find(id => {
      const identity = BRAND_IDENTITIES[id]
      return (
        identity.packages?.includes(packageName) ||
        owners.some(owner => owner && identity.owners?.includes(owner))
      )
    }) ?? null
  )
}

/**
 * Finds a theme that a package name merely mentions, such as a port of a theme.
 * Names are ambiguous (`dracula` is a graph library), so confirm it with
 * `isBrandThemePackage` before applying it.
 */
export function findBrandThemeByName(name: string | null | undefined): PaletteThemeId | null {
  if (!name) return null
  const tokens = `-${normalizeName(name).replaceAll(/[^a-z0-9]+/g, '-')}-`
  return (
    BRAND_THEME_IDS.find(id => BRAND_THEMES[id].keywords.some(k => tokens.includes(`-${k}-`))) ??
    null
  )
}

/** Whether the package metadata says that the package is about the color theme `id`. */
export function isBrandThemePackage(
  id: PaletteThemeId,
  metadata: { keywords?: string[]; repository?: { url?: string } | string },
): boolean {
  const { githubOwners = [] } = BRAND_IDENTITIES[id]
  const repository =
    typeof metadata.repository === 'string' ? metadata.repository : metadata.repository?.url
  const githubOwner = repository?.match(GITHUB_OWNER_RE)?.[1]?.toLowerCase()
  if (githubOwner && githubOwners.includes(githubOwner)) return true

  return (metadata.keywords ?? []).some(keyword => THEME_KEYWORD_RE.test(keyword))
}

const GITHUB_OWNER_RE = /github\.com[/:]([^/]+)\//
