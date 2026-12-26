import { describe, expect, it, vi } from 'vite-plus/test'
import { createConnectorApp } from '../../../cli/src/server'

const TEST_TOKEN = 'test-token-123'
vi.mock('../../../cli/src/logger.ts', () => {
  return {
    logError: () => {},
    logDebug: () => {},
  }
})

describe('connector server', () => {
  describe('GET /team/:scopeTeam/users', () => {
    it('returns 400 for invalid scope:team format (missing @ prefix)', async () => {
      const app = createConnectorApp(TEST_TOKEN)

      const response = await app.fetch(
        new Request('http://localhost/team/netlify%3Adevelopers/users', {
          headers: { Authorization: `Bearer ${TEST_TOKEN}` },
        }),
      )

      expect(response.status).toBe(400)
      const body = await response.json()
      expect(body.message).toContain('Invalid scope:team format')
    })

    it('returns 401 without auth token', async () => {
      const app = createConnectorApp(TEST_TOKEN)

      const response = await app.fetch(
        new Request('http://localhost/team/@netlify%3Adevelopers/users'),
      )

      expect(response.status).toBe(401)
    })
  })

  describe('GET /user/packages', () => {
    it('returns 401 without auth token', async () => {
      const app = createConnectorApp(TEST_TOKEN)

      const response = await app.fetch(new Request('http://localhost/user/packages'))

      expect(response.status).toBe(401)
    })

    it('returns 401 with invalid auth token', async () => {
      const app = createConnectorApp(TEST_TOKEN)

      const response = await app.fetch(
        new Request('http://localhost/user/packages', {
          headers: { Authorization: 'Bearer wrong-token' },
        }),
      )

      expect(response.status).toBe(401)
    })
  })

  describe('GET /user/orgs', () => {
    it('returns 401 without auth token', async () => {
      const app = createConnectorApp(TEST_TOKEN)

      const response = await app.fetch(new Request('http://localhost/user/orgs'))

      expect(response.status).toBe(401)
    })

    it('returns 401 with invalid auth token', async () => {
      const app = createConnectorApp(TEST_TOKEN)

      const response = await app.fetch(
        new Request('http://localhost/user/orgs', {
          headers: { Authorization: 'Bearer wrong-token' },
        }),
      )

      expect(response.status).toBe(401)
    })
  })

  describe('GET /package/:pkg/trust', () => {
    it('returns 401 without auth token', async () => {
      const app = createConnectorApp(TEST_TOKEN)

      const response = await app.fetch(new Request('http://localhost/package/vue/trust'))

      expect(response.status).toBe(401)
    })

    it('returns 400 for invalid package name', async () => {
      const app = createConnectorApp(TEST_TOKEN)

      const response = await app.fetch(
        new Request('http://localhost/package/bad%20name/trust', {
          headers: { Authorization: `Bearer ${TEST_TOKEN}` },
        }),
      )

      expect(response.status).toBe(400)
      const body = (await response.json()) as { message?: string }
      expect(body.message).toContain('Invalid package name format')
    })
  })
})
