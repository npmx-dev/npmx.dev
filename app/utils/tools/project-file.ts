import type { ParsedLockfile } from './lockfile'
import { isLockfile, parseLockfile } from './lockfile'
import { parsePackageJsonText } from './package-json'

export function parseProjectFile(text: string): ParsedLockfile {
  if (isLockfile(text)) return parseLockfile(text)

  const { name, dependencies } = parsePackageJsonText(text)
  return { name, dependencies, packages: [] }
}
