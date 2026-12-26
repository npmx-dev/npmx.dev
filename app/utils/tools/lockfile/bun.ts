import type { LockfilePackage, ParsedLockfile } from './types'
import { parsePackageSpec } from '#shared/utils/parse-package-param'
import { DEPENDENCY_CATEGORIES, toPackageJsonDependency } from '~/utils/tools/package-json'
import { createPackage, getPackageIds, getRanges, lockDependency, toRecord, toText } from './utils'

/** `parent/@scope/name` -> `parent` */
function getParentKey(key: string) {
  const segments = key.split('/')
  segments.pop()
  if (segments.at(-1)?.startsWith('@')) segments.pop()
  return segments.join('/')
}

export function parseBunLockfile(data: Record<string, unknown>): ParsedLockfile {
  const entries = new Map<string, Record<string, unknown>>()
  const packages = new Map<string, LockfilePackage>()

  // `["name@version", …, manifest, …]`: the position of the manifest depends on the source
  for (const [key, value] of Object.entries(toRecord(data.packages))) {
    const tuple: unknown[] = Array.isArray(value) ? value : []
    const { name, version = '' } = parsePackageSpec(toText(tuple[0]) || key)
    entries.set(key, toRecord(tuple.find(item => item !== null && typeof item === 'object')))
    if (/^(?:workspace|link|root):/.test(version)) continue

    const isRegistry = !/[/:]/.test(version)
    packages.set(key, createPackage(key, name, isRegistry ? version : null, isRegistry))
  }

  /** `parent/name` overrides `name` for that parent; null for workspaces, undefined if not locked */
  function resolve(from: string, name: string): LockfilePackage | null | undefined {
    let parent = from
    while (true) {
      const key = parent ? `${parent}/${name}` : name
      if (entries.has(key)) return packages.get(key) || null
      if (!parent) return undefined
      parent = getParentKey(parent)
    }
  }

  for (const pkg of packages.values()) {
    const entry = entries.get(pkg.id)
    const optionalPeers = Array.isArray(entry?.optionalPeers) ? entry.optionalPeers : []
    const ranges = [...getRanges(entry?.dependencies), ...getRanges(entry?.optionalDependencies)]
    const requiredPeers = getRanges(entry?.peerDependencies).filter(
      ([name]) => !optionalPeers.includes(name),
    )
    pkg.dependencies = getPackageIds(ranges.map(([name]) => resolve(pkg.id, name)))
    pkg.peerDependencies = getPackageIds(requiredPeers.map(([name]) => resolve(pkg.id, name)))
  }

  const root = toRecord(toRecord(data.workspaces)[''])
  return {
    name: toText(root.name) || undefined,
    dependencies: DEPENDENCY_CATEGORIES.flatMap(category =>
      getRanges(root[category]).map(([name, range]) =>
        lockDependency(toPackageJsonDependency(name, range, category), resolve('', name)),
      ),
    ),
    packages: [...packages.values()],
  }
}
