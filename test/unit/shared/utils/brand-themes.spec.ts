import type { BrandThemeId } from '#shared/utils/brand-themes'
import { describe, expect, it } from 'vite-plus/test'
import {
  BRAND_GLOW,
  BRAND_THEME_IDS,
  TINT_THEMES,
  BRAND_THEMES,
  brandThemeCss,
  contrastRatio,
  findBrandTheme,
  findBrandThemeByName,
  isBrandThemePackage,
  mixColors,
  resolveBrandLight,
  resolveBrandPalette,
  toHexColor,
} from '#shared/utils/brand-themes'
import { SHOWCASED_FRAMEWORKS } from '~/utils/frameworks'

describe('findBrandTheme', () => {
  it.each([
    [{ packageName: '@catppuccin/palette' }, 'catppuccin'],
    [{ packageName: '@rose-pine/palette' }, 'rose-pine'],
    [{ owner: 'catppuccin' }, 'catppuccin'],
    [{ owner: '~rose-pine' }, 'rose-pine'],
    [{ packageName: 'dracula-theme' }, 'dracula'],
    [{ packageName: 'nord' }, 'nord'],
    [{ packageName: 'svelte' }, 'svelte'],
    [{ packageName: '@sveltejs/kit' }, 'svelte'],
    [{ packageName: '@angular/core' }, 'angular'],
    [{ owner: 'astrojs' }, 'astro'],
  ])('matches %o', (options, id) => {
    expect(findBrandTheme(options)).toBe(id)
  })

  it.each([
    { packageName: 'dracula' },
    { packageName: 'svelte-preprocess' },
    { packageName: 'react-table' },
    { packageName: 'catppuccin' },
    { packageName: '@uiw/codemirror-theme-dracula' },
    { packageName: '@nordhealth/css' },
    { owner: 'someone' },
    {},
  ])('ignores %o', options => {
    expect(findBrandTheme(options)).toBeNull()
  })
})

describe('findBrandThemeByName', () => {
  it.each([
    ['dracula', 'dracula'],
    ['@uiw/codemirror-theme-dracula', 'dracula'],
    ['@fsegurai/codemirror-theme-nord', 'nord'],
    ['@uiw/codemirror-theme-tokyonight', 'tokyo-night'],
  ])('finds %s', (name, id) => {
    expect(findBrandThemeByName(name)).toBe(id)
  })

  it.each(['react', '@nordhealth/css', 'nordic-ui', ''])('ignores %s', name => {
    expect(findBrandThemeByName(name)).toBeNull()
  })
})

describe('isBrandThemePackage', () => {
  it('confirms by theme keywords', () => {
    expect(isBrandThemePackage('dracula', { keywords: ['codemirror', 'theme'] })).toBe(true)
    expect(isBrandThemePackage('dracula', { keywords: ['bulma-theme'] })).toBe(true)
  })

  it('confirms by repository owner', () => {
    expect(
      isBrandThemePackage('catppuccin', {
        repository: 'git+https://github.com/catppuccin/palette.git',
      }),
    ).toBe(true)
  })

  it('rejects unrelated packages that share the name', () => {
    expect(isBrandThemePackage('dracula', { keywords: ['graph', 'data-structure'] })).toBe(false)
    expect(isBrandThemePackage('dracula', {})).toBe(false)
    expect(
      isBrandThemePackage('dracula', {
        repository: { url: 'git+https://github.com/someone/dracula.js.git' },
      }),
    ).toBe(false)
  })
})

describe('resolveBrandPalette', () => {
  it.each(BRAND_THEME_IDS.flatMap(id => [`${id}:dark`, `${id}:light`]))(
    'keeps %s readable',
    key => {
      const [id, mode] = key.split(':') as [(typeof BRAND_THEME_IDS)[number], 'dark' | 'light']
      const palette = resolveBrandPalette(id, mode)
      const bg = palette['--bg']!

      expect(contrastRatio(palette['--fg']!, bg)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(palette['--fg-muted']!, bg)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(palette['--fg-subtle']!, bg)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it('lets a chosen accent color win', () => {
    expect(brandThemeCss('catppuccin')).toContain('--accent:var(--accent-color,')
  })
})

const TINT_THEME_IDS = Object.keys(TINT_THEMES) as Array<keyof typeof TINT_THEMES>

describe('brandThemeCss', () => {
  it('tints surfaces and the accent of a framework theme', () => {
    const css = brandThemeCss('svelte')

    expect(css).toContain("html:root[data-brand='svelte'][data-theme='dark']")
    expect(css).toContain("html:root[data-brand='svelte'][data-theme='light']")
    expect(css).toContain('--bg:color-mix(in oklch, oklch(0.171 0 0), #')
    expect(css).toContain('--accent:var(--accent-color,')
  })

  it('sets the brand light for dark and light', () => {
    const css = brandThemeCss('catppuccin')
    expect(css).toContain('--brand-1:#cba6f7;--brand-2:#f5c2e7;--brand-3:#89b4fa}')
    expect(css).toContain('--brand-1:#8839ef;--brand-2:#ea76cb;--brand-3:#1e66f5}')
  })

  it.each(TINT_THEME_IDS)('keeps the %s accent readable', id => {
    const css = brandThemeCss(id)
    expect(css.match(/--accent:var\(--accent-color, (#[0-9a-f]{6})\)/g)).toHaveLength(2)
  })
})

describe('landing page projects', () => {
  it.each(SHOWCASED_FRAMEWORKS.map(({ name, package: packageName }) => [name, packageName]))(
    'has a theme for %s',
    (_name, packageName) => {
      const id = findBrandTheme({ packageName })
      expect(id).not.toBeNull()
      expect(brandThemeCss(id!)).toContain(`data-brand='${id}'`)
    },
  )

  it.each(SHOWCASED_FRAMEWORKS.map(({ color, package: packageName }) => [packageName, color]))(
    'uses the landing color for %s',
    (packageName, color) => {
      const id = findBrandTheme({ packageName })!
      const accent =
        id in TINT_THEMES
          ? TINT_THEMES[id as keyof typeof TINT_THEMES].accent
          : BRAND_THEMES[id as keyof typeof BRAND_THEMES].dark.accent
      expect(accent).toBe(color)
    },
  )
})

describe('toHexColor', () => {
  it('converts oklch colors and keeps hex', () => {
    expect(toHexColor('oklch(1 0 0)')).toBe('#ffffff')
    expect(toHexColor('oklch(0 0 0)')).toBe('#000000')
    expect(toHexColor('oklch(0.6279 0.2577 29.23)')).toBe('#ff0000')
    expect(toHexColor('#1e1e2e')).toBe('#1e1e2e')
  })
})

describe('resolveBrandLight', () => {
  const DEFAULTS = {
    dark: {
      '--bg': toHexColor('oklch(0.171 0 0)'),
      '--fg': toHexColor('oklch(0.982 0 0)'),
      '--fg-muted': toHexColor('oklch(0.849 0 0)'),
      '--fg-subtle': toHexColor('oklch(0.773 0 0)'),
    },
    light: {
      '--bg': '#ffffff',
      '--fg': toHexColor('oklch(0.046 0 0)'),
      '--fg-muted': toHexColor('oklch(0.198 0 0)'),
      '--fg-subtle': toHexColor('oklch(0.28 0 0)'),
    },
  }

  function getColors(id: BrandThemeId, mode: 'dark' | 'light') {
    if (id in TINT_THEMES) return DEFAULTS[mode]
    return resolveBrandPalette(id as (typeof BRAND_THEME_IDS)[number], mode)
  }

  it.each(
    [...BRAND_THEME_IDS, ...TINT_THEME_IDS].flatMap(id => [
      [id, 'dark'] as const,
      [id, 'light'] as const,
    ]),
  )('keeps text readable under the %s light in %s mode', (id, mode) => {
    const colors = getColors(id, mode)
    const bg = colors['--bg']!

    // The light lies over both the text and the page where it is brightest
    for (const light of resolveBrandLight(id, mode)) {
      const lit = (color: string) => mixColors(color, light, BRAND_GLOW[mode])
      for (const text of [colors['--fg']!, colors['--fg-muted']!, colors['--fg-subtle']!]) {
        expect(contrastRatio(lit(text), lit(bg)), `${text} under ${light}`).toBeGreaterThanOrEqual(
          4.5,
        )
      }
    }
  })
})
