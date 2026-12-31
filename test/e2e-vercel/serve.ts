/**
 * Serves the server function of a `NITRO_PRESET=vercel` build on its own, without the static
 * files that Vercel serves from its CDN, so tests catch server code that depends on them.
 */
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import process from 'node:process'
import { Readable } from 'node:stream'
import { pathToFileURL } from 'node:url'

const entry = join(import.meta.dirname, '../../.vercel/output/functions/__server.func/index.mjs')
if (!existsSync(entry)) {
  throw new Error(`${entry} does not exist. Run \`vp run build:test:vercel\` first.`)
}

const { default: handler } = (await import(pathToFileURL(entry).href)) as {
  default: { fetch: (req: Request) => Promise<Response> }
}
const port = Number(process.env.PORT || 5679)

createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `127.0.0.1:${port}`}`)
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v)
    } else if (value !== undefined) {
      headers.set(key, value)
    }
  }
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  const request = new Request(url, {
    method: req.method,
    headers,
    ...(hasBody ? { body: Readable.toWeb(req) as BodyInit, duplex: 'half' } : {}),
  } as RequestInit)
  const response = await handler.fetch(request)
  res.statusCode = response.status
  res.statusMessage = response.statusText
  response.headers.forEach((value, key) => {
    if (key !== 'set-cookie') res.setHeader(key, value)
  })
  const cookies = response.headers.getSetCookie()
  if (cookies.length) res.setHeader('set-cookie', cookies)
  if (response.body) {
    Readable.fromWeb(response.body as any).pipe(res)
  } else {
    res.end()
  }
}).listen(port, '127.0.0.1', () => {
  // eslint-disable-next-line no-console
  console.log(`Serving ${entry} on http://127.0.0.1:${port}`)
})
