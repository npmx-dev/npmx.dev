import { createSafeFetch } from '@atproto-labs/fetch-node'
import { Client } from '@atproto/lex'
import { describe, expect, it, vi } from 'vite-plus/test'
import { OAUTH_FETCH_OPTIONS, PDS_FETCH_OPTIONS, pdsFetch } from '#server/utils/atproto/pds-fetch'
import * as app from '#shared/types/lexicons/app'
import type { LookupFunction } from 'node:net'

/** A lookup that resolves every hostname to loopback. */
const loopbackLookup = ((_hostname, _options, callback) => {
  callback(null, '127.0.0.1', 4)
}) as LookupFunction

function fetchWith(overrides: Parameters<typeof createSafeFetch>[0] = {}) {
  return createSafeFetch({
    ...PDS_FETCH_OPTIONS,
    allowHttp: false,
    allowCustomPort: false,
    allowPrivateIps: false,
    ...overrides,
  })
}

/** createSafeFetch rejects the same way `fetch` does: `TypeError` with a cause. */
async function blockedReason(promise: Promise<unknown>): Promise<string> {
  const error = await promise.catch((err: unknown) => err)
  expect(error).toBeInstanceOf(TypeError)
  return (error as { cause?: Error }).cause?.message ?? ''
}

describe('pdsFetch', () => {
  it('keeps the strict production policy outside dev', async () => {
    expect(PDS_FETCH_OPTIONS).toMatchObject({
      allowHttp: false,
      allowCustomPort: false,
      allowPrivateIps: false,
    })
    expect(await blockedReason(pdsFetch('https://127.0.0.1/xrpc', { redirect: 'follow' }))).toMatch(
      /non-unicast/,
    )
  })

  it('rejects a loopback PDS url', async () => {
    expect(
      await blockedReason(fetchWith()('https://127.0.0.1/xrpc', { redirect: 'follow' })),
    ).toMatch(/non-unicast/)
  })

  it('rejects a PDS hostname that resolves to a private address', async () => {
    expect(
      await blockedReason(
        fetchWith({ lookup: loopbackLookup })('https://pds.example-pds.com/xrpc', {
          redirect: 'follow',
        }),
      ),
    ).toMatch(/non-unicast/)
  })

  it('rejects an http PDS url in production', async () => {
    const fetchStub = vi.fn(async () => new Response('{}'))
    await expect(
      fetchWith({ fetch: fetchStub })('http://pds.example-pds.com/xrpc', {
        redirect: 'follow',
      }),
    ).rejects.toThrow(/Forbidden protocol/)
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('rejects a custom port in production', async () => {
    const fetchStub = vi.fn(async () => new Response('{}'))
    await expect(
      fetchWith({ fetch: fetchStub })('https://pds.example-pds.com:8443/xrpc', {
        redirect: 'follow',
      }),
    ).rejects.toThrow(/ports not allowed/)
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('allows an http PDS url in development', async () => {
    const fetchStub = vi.fn(async () => new Response('{}', { status: 200 }))
    const response = await fetchWith({
      fetch: fetchStub,
      allowHttp: true,
      allowCustomPort: true,
    })('http://pds.example-pds.com:8080/xrpc', { redirect: 'follow' })
    expect(response.status).toBe(200)
    expect(fetchStub).toHaveBeenCalledOnce()
  })

  it('allows a public https PDS host', async () => {
    const fetchStub = vi.fn(async () => new Response('{}', { status: 200 }))
    const response = await fetchWith({ fetch: fetchStub })('https://pds.example-pds.com/xrpc', {
      redirect: 'follow',
    })
    expect(response.status).toBe(200)
  })

  it('blocks a private hop re-dispatched through the guarded dispatcher', async () => {
    // undici follows a 302 by dispatching the next hop through the dispatcher
    // createSafeFetch attached to the request; this stands in for that hop.
    const fetchStub = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const dispatcher = (init as { dispatcher?: unknown } | undefined)?.dispatcher
      return fetch('https://10.0.0.1/xrpc', { dispatcher } as RequestInit)
    })

    expect(
      await blockedReason(
        fetchWith({ fetch: fetchStub })('https://pds.example-pds.com/start', {
          redirect: 'follow',
        }),
      ),
    ).toMatch(/non-unicast/)
    expect(fetchStub).toHaveBeenCalledOnce()
  })

  it('requires an explicit redirect mode', async () => {
    await expect(fetchWith()('https://pds.example-pds.com/xrpc')).rejects.toThrow(
      /redirect must be/,
    )
  })

  it('allows the oauth client to rely on the default follow mode', async () => {
    const fetchStub = vi.fn(async () => new Response('{}'))
    // Token and session requests are built from `new Request(url, init)` with
    // no `redirect`, which the pds options would reject.
    const fetch = createSafeFetch({
      ...OAUTH_FETCH_OPTIONS,
      allowHttp: false,
      allowCustomPort: false,
      allowPrivateIps: false,
      fetch: fetchStub,
    })
    await fetch('https://auth.example-pds.com/oauth/token', { method: 'POST' })
    expect(fetchStub).toHaveBeenCalledOnce()
  })

  it('is compatible with how @atproto/lex calls fetch', async () => {
    // lex sets `redirect: 'follow'` itself; without that, the explicit-redirect
    // check above would (correctly) reject every lex request.
    const calls: Array<{ url: string; redirect?: RequestRedirect }> = []
    const fetchStub = vi.fn(async (input: RequestInfo | URL) => {
      calls.push({
        url: input instanceof Request ? input.url : String(input),
        // createSafeFetch turns the init into a Request before calling fetch.
        redirect: input instanceof Request ? input.redirect : undefined,
      })
      return Response.json({})
    })

    const lex = new Client({
      service: 'https://pds.example-pds.com',
      fetch: fetchWith({ fetch: fetchStub }),
    })
    await lex.get(app.bsky.actor.profile, { repo: 'did:plc:alice', rkey: 'self' }).catch(() => {})

    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({
      url: expect.stringContaining('https://pds.example-pds.com/xrpc/'),
      redirect: 'follow',
    })
  })
})
