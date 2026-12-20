import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

vi.mock('nuxt/kit', () => ({
  createResolver: () => ({ resolve: (path: string) => path }),
  defineNuxtModule: <T>(module: T) => module,
}))

const { default: ogImageFonts } = await import('../../../modules/og-image-fonts')

type Hook = (...args: any[]) => unknown

function setupModule(options: object = { dev: false, ogImage: {} }) {
  const nuxtHooks: Record<string, Hook> = {}
  const nuxt = {
    options,
    hook: (name: string, fn: Hook) => {
      nuxtHooks[name] = fn
    },
  }
  ;(ogImageFonts as unknown as { setup: (options: object, nuxt: object) => void }).setup({}, nuxt)
  return { nuxtHooks }
}

function initNitro(nuxtHooks: Record<string, Hook>, publicAssets: object[]) {
  const nitroHooks: Record<string, Hook> = {}
  const nitro = {
    options: { publicAssets, serverAssets: [] as object[] },
    hooks: {
      hook: (name: string, fn: Hook) => {
        nitroHooks[name] = fn
      },
    },
  }
  nuxtHooks['nitro:init']!(nitro)
  return { nitro, nitroHooks }
}

describe('og-image-fonts module', () => {
  let publicDir: string

  beforeEach(() => {
    publicDir = mkdtempSync(join(tmpdir(), 'og-image-fonts-'))
  })

  afterEach(() => {
    rmSync(publicDir, { recursive: true, force: true })
  })

  it.each([
    { dev: true, ogImage: {} },
    { dev: false, ogImage: false },
    { dev: false, ogImage: { enabled: false } },
  ])('does nothing with %j', options => {
    expect(setupModule(options).nuxtHooks).toEqual({})
  })

  it('replaces the nuxt-og-image font resolver', () => {
    const { nuxtHooks } = setupModule()
    const nitroConfig = { virtual: { '#og-image-virtual/public-assets.mjs': () => '' } }
    nuxtHooks['nitro:config']!(nitroConfig)

    expect(nitroConfig.virtual['#og-image-virtual/public-assets.mjs']).toBe(
      `export { resolve } from "./runtime/server/og-image-font-assets"`,
    )
  })

  it('fails the build when nuxt-og-image no longer registers the font resolver', () => {
    const { nuxtHooks } = setupModule()

    expect(() => nuxtHooks['nitro:config']!({ virtual: {} })).toThrow(
      'nuxt-og-image no longer registers `#og-image-virtual/public-assets.mjs`',
    )
  })

  it('bundles the font files of each public asset directory as server assets', async () => {
    const fontsDir = join(publicDir, 'fonts')
    mkdirSync(fontsDir)
    writeFileSync(join(fontsDir, 'geist.woff2'), '')
    writeFileSync(join(publicDir, 'favicon.ico'), '')
    const { nuxtHooks } = setupModule()
    const { nitro, nitroHooks } = initNitro(nuxtHooks, [
      { dir: fontsDir, baseURL: '/_nuxt/fonts' },
      { dir: join(publicDir, 'missing'), baseURL: '/_og-static-fonts' },
      { dir: publicDir, baseURL: '/' },
    ])
    await nitroHooks['rollup:before']!()

    expect(nitro.options.serverAssets).toEqual([
      {
        baseName: 'og-image-fonts/_nuxt/fonts',
        dir: fontsDir,
        pattern: '**/*.{woff2,woff,ttf,otf}',
      },
      { baseName: 'og-image-fonts', dir: publicDir, pattern: '**/*.{woff2,woff,ttf,otf}' },
    ])
  })

  it('fails the build when there are no font files to bundle', async () => {
    writeFileSync(join(publicDir, 'index.html'), '')
    const { nuxtHooks } = setupModule()
    const { nitroHooks } = initNitro(nuxtHooks, [{ dir: publicDir, baseURL: '/' }])

    await expect(nitroHooks['rollup:before']!()).rejects.toThrow('No font files found')
  })
})
