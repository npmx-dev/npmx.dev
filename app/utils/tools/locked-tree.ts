import type { PackageHealth } from '#shared/types/dependency-analysis'
import type { ResolvedTree } from '~/utils/dependency-tree'
import type { LockfilePackage } from './lockfile'
import type { PackageJsonDependency } from './package-json'
import { getReachablePackages } from './lockfile/utils'

function getRelease({ name, version }: LockfilePackage) {
  return `${name}@${version}`
}

/**
 * Packages of the root project by id, without those of other workspaces. A peer that nothing else
 * installs is listed as a dependency of the package that requires it.
 */
export function getInstalledPackages(
  dependencies: PackageJsonDependency[],
  packages: LockfilePackage[],
): Map<string, LockfilePackage> {
  const packagesById = new Map(packages.map(pkg => [pkg.id, pkg]))
  const directIds = dependencies.flatMap(dep => dep.packageId || [])
  const installed = new Map(getReachablePackages(directIds, packagesById).map(pkg => [pkg.id, pkg]))
  // Compare by version, as the same peer can be locked under several ids
  const releases = new Set(Array.from(installed.values(), getRelease))

  for (const { id, peerDependencies } of installed.values()) {
    for (const peerId of peerDependencies) {
      const peer = packagesById.get(peerId)
      if (!peer || releases.has(getRelease(peer))) continue
      const pkg = installed.get(id)!
      installed.set(id, { ...pkg, dependencies: [...pkg.dependencies, peerId] })
      for (const added of getReachablePackages([peerId], packagesById)) {
        if (!installed.has(added.id)) installed.set(added.id, added)
        releases.add(getRelease(added))
      }
    }
  }
  return installed
}

export function buildLockedTrees(
  dependencies: PackageJsonDependency[],
  packagesById: ReadonlyMap<string, LockfilePackage>,
  health: ReadonlyMap<string, PackageHealth>,
): Map<string, ResolvedTree> {
  const analyzed = [...health.values()]
  const vulnerablePackages = analyzed.filter(pkg => pkg.vulnerabilities.length > 0)
  const deprecatedPackages = analyzed.flatMap(({ name, version, deprecated }) =>
    deprecated ? [{ name, version, message: deprecated }] : [],
  )

  const trees = new Map<string, ResolvedTree>()
  for (const { name, packageId } of dependencies) {
    if (!packageId) continue
    const packages = getReachablePackages([packageId], packagesById).map(pkg => ({
      id: pkg.id,
      name: pkg.name,
      version: pkg.version,
      nonRegistry: pkg.nonRegistry,
      dependencies: pkg.dependencies,
      size: health.get(getRelease(pkg))?.size || 0,
    }))
    trees.set(name, { packages, vulnerablePackages, deprecatedPackages })
  }
  return trees
}
