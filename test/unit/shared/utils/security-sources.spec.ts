import { describe, expect, it } from 'vite-plus/test'
import { hasTransientSourceFailure } from '#shared/utils/security-sources'

describe('hasTransientSourceFailure', () => {
  it('is true when a source failed or only partially completed', () => {
    expect(hasTransientSourceFailure({ osv: 'failed' })).toBe(true)
    // a partial scan is missing findings, so it must not be cached for the full hour
    expect(hasTransientSourceFailure({ osv: 'partial' })).toBe(true)
  })

  it('is false when every source completed', () => {
    expect(hasTransientSourceFailure({ osv: 'ok' })).toBe(false)
    expect(hasTransientSourceFailure({})).toBe(false)
  })
})
