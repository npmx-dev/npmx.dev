import { describe, expect, it, vi } from 'vite-plus/test'

vi.stubGlobal('defineNuxtConfig', (config: unknown) => config)

const { routeRules } = (await import('../../nuxt.config')).default as unknown as {
  routeRules: Record<string, Record<string, unknown>>
}

describe('route rules', () => {
  it('takes the package file route off ISR without a cache-control header route', () => {
    expect(routeRules['/api/registry/file/**']).toEqual({ isr: false })
  })
})
