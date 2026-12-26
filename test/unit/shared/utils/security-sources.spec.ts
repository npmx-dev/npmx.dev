import type { VulnerabilitySummary } from '#shared/types/dependency-analysis'
import { describe, expect, it } from 'vite-plus/test'
import { countBySeverity, hasTransientSourceFailure } from '#shared/utils/security-sources'

function vuln(id: string, severity: VulnerabilitySummary['severity']): VulnerabilitySummary {
  return {
    id,
    summary: id,
    severity,
    aliases: [],
    url: `https://osv.dev/vulnerability/${id}`,
    sources: ['osv'],
  }
}

describe('hasTransientSourceFailure', () => {
  it('is true for failed, unavailable, or partial (degraded) sources', () => {
    expect(hasTransientSourceFailure({ osv: 'failed' })).toBe(true)
    expect(hasTransientSourceFailure({ osv: 'ok', socket: 'unavailable' })).toBe(true)
    expect(hasTransientSourceFailure({ osv: 'failed', socket: 'ok' })).toBe(true)
    // a partial scan is degraded, so it must not be cached for the full hour
    expect(hasTransientSourceFailure({ osv: 'partial', socket: 'unconfigured' })).toBe(true)
  })

  it('is false for complete or stably-unconfigured results', () => {
    expect(hasTransientSourceFailure({ osv: 'ok' })).toBe(false)
    expect(hasTransientSourceFailure({})).toBe(false)
    expect(hasTransientSourceFailure({ osv: 'ok', socket: 'ok' })).toBe(false)
    expect(hasTransientSourceFailure({ osv: 'ok', socket: 'unconfigured' })).toBe(false)
  })
})

describe('countBySeverity', () => {
  it('counts each severity, with unknown contributing only to the total', () => {
    expect(
      countBySeverity([
        vuln('A', 'critical'),
        vuln('B', 'high'),
        vuln('C', 'high'),
        vuln('D', 'low'),
        vuln('E', 'unknown'),
      ]),
    ).toEqual({ total: 5, critical: 1, high: 2, moderate: 0, low: 1 })
  })
})
