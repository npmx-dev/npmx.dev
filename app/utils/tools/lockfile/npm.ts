import type { LockfilePackage, ParsedLockfile } from './types'
import { DEPENDENCY_CATEGORIES, toPackageJsonDependency } from '~/utils/tools/package-json'
import { createPackage, getPackageIds, getRanges, lockDependency, toRecord, toText } from './utils'

const MODULES_DIR = 'node_modules/'

function getInstalledName(location: string) {
  return location.slice(location.lastIndexOf(MODULES_DIR) + MODULES_DIR.length)
}

function isRemoteTarball(range: string) {
  return /^https?:/i.test(range)
}

export function parseNpmLockfile(data: Record<string, unknown>): ParsedLockfile {
  const entries = new Map(
    Object.entries(toRecord(data.packages)).map(([key, entry]) => [key, toRecord(entry)]),
  )

  const packages = new Map<string, LockfilePackage>()
  for (const [location, entry] of entries) {
    if (!location.includes(MODULES_DIR) || entry.link) continue

    const name = toText(entry.name) || getInstalledName(location)
    const version = toText(entry.version)
    const isRegistry = version !== null && !/^(?:git|file:)/.test(toText(entry.resolved) || '')
    packages.set(location, createPackage(location, name, version, isRegistry))
  }

  /** Null for links, undefined if not installed */
  function resolve(from: string, name: string): LockfilePackage | null | undefined {
    let directory = from
    while (true) {
      const location = `${directory && `${directory}/`}${MODULES_DIR}${name}`
      if (entries.has(location)) return packages.get(location) || null
      if (!directory) return undefined
      directory = directory.slice(0, Math.max(0, directory.lastIndexOf('/')))
    }
  }

  /** `resolved` is a tarball URL for registry packages too, only the range tells them apart */
  function resolveRange(from: string, name: string, range: string) {
    const pkg = resolve(from, name)
    if (pkg && isRemoteTarball(range)) pkg.nonRegistry = true
    return pkg
  }

  for (const pkg of packages.values()) {
    const entry = entries.get(pkg.id)
    const peersMeta = toRecord(entry?.peerDependenciesMeta)
    const requiredPeers = getRanges(entry?.peerDependencies).filter(
      ([name]) => !toRecord(peersMeta[name]).optional,
    )
    const ranges = [...getRanges(entry?.dependencies), ...getRanges(entry?.optionalDependencies)]
    const resolveAll = (all: typeof ranges) =>
      getPackageIds(all.map(([name, range]) => resolveRange(pkg.id, name, range)))
    pkg.dependencies = resolveAll(ranges)
    pkg.peerDependencies = resolveAll(requiredPeers)
  }

  const root = entries.get('')
  return {
    name: toText(root?.name) || undefined,
    dependencies: DEPENDENCY_CATEGORIES.flatMap(category =>
      getRanges(root?.[category]).map(([name, range]) =>
        lockDependency(
          toPackageJsonDependency(name, range, category),
          resolveRange('', name, range),
        ),
      ),
    ),
    packages: [...packages.values()],
  }
}
