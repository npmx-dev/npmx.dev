import type { ParsedLockfile } from '~/utils/tools/lockfile'

export function getPackage(lockfile: ParsedLockfile, id: string) {
  return lockfile.packages.find(pkg => pkg.id === id)
}

export function listDirect(lockfile: ParsedLockfile) {
  return lockfile.dependencies.map(
    dep => `${dep.category}:${dep.name}@${dep.range} -> ${dep.packageId || 'none'}`,
  )
}
