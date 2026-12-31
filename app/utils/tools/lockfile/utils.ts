import type { PackageJsonDependency } from '~/utils/tools/package-json'
import type { LockfilePackage } from './types'

export function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

export function toText(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

export function getRanges(section: unknown): [name: string, range: string][] {
  return Object.entries(toRecord(section)).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  )
}

export function createPackage(
  id: string,
  name: string,
  version: string | null,
  isRegistry: boolean,
): LockfilePackage {
  return {
    id,
    name,
    version,
    // npm name of packages from jsr.io
    nonRegistry: !isRegistry || name.startsWith('@jsr/'),
    dependencies: [],
    peerDependencies: [],
  }
}

/** `pkg` is null for a linked local directory, e.g. a workspace, and undefined if not locked */
export function lockDependency(
  dependency: PackageJsonDependency,
  pkg: LockfilePackage | null | undefined,
): PackageJsonDependency {
  if (pkg === null) return { ...dependency, nonRegistry: true }
  if (!pkg) return dependency
  return {
    ...dependency,
    packageName: pkg.name,
    version: pkg.version || undefined,
    nonRegistry: pkg.nonRegistry,
    packageId: pkg.id,
  }
}

export function getReachablePackages(
  ids: string[],
  packagesById: ReadonlyMap<string, LockfilePackage>,
): LockfilePackage[] {
  const reachable = new Set(ids)
  const packages: LockfilePackage[] = []
  for (const id of reachable) {
    const pkg = packagesById.get(id)
    if (!pkg) continue
    packages.push(pkg)
    for (const dependency of pkg.dependencies) reachable.add(dependency)
  }
  return packages
}

export function getPackageIds(packages: (LockfilePackage | null | undefined)[]): string[] {
  const ids = new Set<string>()
  for (const pkg of packages) {
    if (pkg) ids.add(pkg.id)
  }
  return [...ids]
}
