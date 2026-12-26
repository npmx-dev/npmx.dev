/**
 * How each format locks a package:
 *
 * - npm.ts:  `"node_modules/a": { "version": "1.2.0", "dependencies": { "b": "^1.0.0" } }`
 * - pnpm.ts: `a@1.2.0(peer@1.0.0): { dependencies: { b: 1.0.0 } }`
 * - yarn.ts: `"a@npm:^1.0.0":`, followed by the version and dependencies
 * - bun.ts:  `"a": ["a@1.2.0", "", { "dependencies": { "b": "^1.0.0" } }, "sha512-…"]`
 */
import type { ParsedLockfile } from './types'
import { parseJSONC } from 'confbox/jsonc'
import { parseBunLockfile } from './bun'
import { parseNpmLockfile } from './npm'
import { parsePnpmLockfile } from './pnpm'
import { toRecord } from './utils'
import { parseYarnLockfile } from './yarn'

export type * from './types'

export function isLockfile(text: string): boolean {
  return text.trimStart().startsWith('{')
    ? /"lockfileVersion"\s*:/.test(text)
    : /^(?:#!.*\bbun\b|__metadata:|lockfileVersion:)/m.test(text)
}

function parseJSON(text: string) {
  try {
    // bun.lock has trailing commas
    return toRecord(parseJSONC(text, { allowTrailingComma: true }))
  } catch {
    throw new Error('Invalid lockfile: could not parse JSON')
  }
}

export function parseLockfile(text: string): ParsedLockfile {
  if (/^#!.*\bbun\b/.test(text)) {
    throw new Error('Unsupported lockfile: convert bun.lockb to the text-based bun.lock first')
  }

  if (text.trimStart().startsWith('{')) {
    const data = parseJSON(text)
    if ('lockfileVersion' in data) {
      if ('workspaces' in data) return parseBunLockfile(data)
      if ('packages' in data) return parseNpmLockfile(data)
    }
  } else if (/^__metadata:/m.test(text)) {
    return parseYarnLockfile(text)
  } else if (/^lockfileVersion:/m.test(text)) {
    try {
      return parsePnpmLockfile(text)
    } catch {
      throw new Error('Invalid lockfile: could not parse YAML')
    }
  }

  throw new Error('Invalid lockfile: unknown format')
}
