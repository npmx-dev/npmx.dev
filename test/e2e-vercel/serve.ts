/**
 * Serves the server function of a `NITRO_PRESET=vercel` build on its own, without the static
 * files that Vercel serves from its CDN, so tests catch server code that depends on them.
 */
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const entry = join(import.meta.dirname, '../../.vercel/output/functions/__fallback.func/index.mjs')
if (!existsSync(entry)) {
  throw new Error(`${entry} does not exist. Run \`vp run build:test:vercel\` first.`)
}

const { default: listener } = await import(pathToFileURL(entry).href)
const port = Number(process.env.PORT || 5679)

createServer(listener).listen(port, '127.0.0.1', () => {
  // eslint-disable-next-line no-console
  console.log(`Serving ${entry} on http://127.0.0.1:${port}`)
})
