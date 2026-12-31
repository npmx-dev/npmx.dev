import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { getSampleStats, shouldUseSampleStats } from '#server/utils/contributor-sample'

const github = vi.hoisted(() => ({ orgToken: '' }))

vi.mock('nuxt/server', () => ({ useRuntimeConfig: () => ({ github }) }))

describe('shouldUseSampleStats', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    github.orgToken = ''
  })

  it.each([
    ['preview', '', true],
    ['preview', 'token', false],
    ['production', '', false],
    [undefined, '', false],
  ])('in %s with the token "%s" is %s', (environment, token, expected) => {
    vi.stubEnv('VERCEL_ENV', environment)
    github.orgToken = token

    expect(shouldUseSampleStats()).toBe(expected)
  })
})

describe('getSampleStats', () => {
  it('returns the same made-up people every time', () => {
    const { overview } = getSampleStats()

    expect(overview.contributors).toHaveLength(340)
    expect(overview.contributors.every(({ id }) => id < 0)).toBe(true)
    expect(getSampleStats().overview).toEqual(overview)
  })
})
