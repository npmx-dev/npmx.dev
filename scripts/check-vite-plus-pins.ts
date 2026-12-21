/* oxlint-disable no-console */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { colors } from './utils/colors.ts'

const ROOT_DIRECTORY = join(import.meta.dirname, '..')

interface PackageJson {
  name?: string
  version: string
  dependencies?: Record<string, string>
}

async function readInstalled(name: string): Promise<PackageJson> {
  const contents = await readFile(
    join(ROOT_DIRECTORY, 'node_modules', name, 'package.json'),
    'utf-8',
  )
  return JSON.parse(contents) as PackageJson
}

const vitePlus = await readInstalled('vite-plus')
const pinnedVite = vitePlus.dependencies?.vite?.split('@').at(-1)
const pinnedVitest = vitePlus.dependencies?.vitest

if (!pinnedVite || !pinnedVitest) {
  console.error(colors.red(`Could not read the versions pinned by vite-plus@${vitePlus.version}.`))
  process.exit(1)
}

const expectedVersions: Array<[string, string]> = [
  ['vite', pinnedVite],
  ['@vitest/browser-playwright', pinnedVitest],
  ['@vitest/coverage-v8', pinnedVitest],
]

const mismatches: string[] = []
for (const [name, expected] of expectedVersions) {
  const { version } = await readInstalled(name)
  if (version !== expected) {
    mismatches.push(
      colors.red(`  ${name}@${version}`) +
        colors.dim(` should be ${expected} to match vite-plus@${vitePlus.version}`),
    )
  }
}

if (mismatches.length > 0) {
  console.error(
    `vite-plus@${vitePlus.version} pins vite@${pinnedVite} and Vitest ${pinnedVitest}:\n`,
  )
  console.error(mismatches.join('\n'))
  console.error(
    colors.dim('\nUpdate the vite-plus catalog in pnpm-workspace.yaml, then run pnpm install.'),
  )
  process.exit(1)
}

console.log(colors.green(`vite and Vitest match vite-plus@${vitePlus.version}.`))
