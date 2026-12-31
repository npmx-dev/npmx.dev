import { H3 } from 'nitro/h3'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DIRECT_DEPS_HEALTH_MAX } from '#shared/utils/constants'

const { analyzePackages } = vi.hoisted(() => ({ analyzePackages: vi.fn() }))
vi.mock('#server/utils/dependency-analysis', () => ({ analyzePackages }))

import handler from '#server/api/registry/packages-health.post'

function post(body: unknown) {
  return new H3().post('/**', handler).fetch(
    new Request('http://localhost/api/registry/packages-health', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
}

describe('packages-health', () => {
  beforeEach(() => {
    analyzePackages.mockReset().mockResolvedValue({ packages: [], failedQueries: 1 })
  })

  it('checks the valid packages and counts the others as failed', async () => {
    const valid = { name: '@scope/a', version: '1.0.0' }
    const response = await post({
      packages: [valid, { name: 'node_modules', version: '1.0.0' }, { name: 'b', version: '../1' }],
    })
    expect(response.status).toBe(200)
    expect(analyzePackages).toHaveBeenCalledWith([valid])
    expect(await response.json()).toEqual({ packages: [], failedQueries: 3 })
  })

  it('answers 400 to a malformed or too large body', async () => {
    const pkg = { name: 'a', version: '1.0.0' }
    for (const packages of [
      undefined,
      [{ name: 'a' }],
      Array.from({ length: DIRECT_DEPS_HEALTH_MAX + 1 }, () => pkg),
    ]) {
      expect((await post({ packages })).status).toBe(400)
    }
    expect(analyzePackages).not.toHaveBeenCalled()
  })
})
