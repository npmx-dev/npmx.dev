import type { PackageJsonDependency } from '~/utils/tools/package-json'

export interface LockfilePackage {
  /** Key in the lockfile. Copies of the same `name@version` have different ids. */
  id: string
  /** Registry name, not the alias it may be installed under */
  name: string
  /** Null when it is not locked, e.g. for local directories */
  version: string | null
  nonRegistry: boolean
  /** Package ids; may form cycles */
  dependencies: string[]
  /** Package ids of required peers; always empty for yarn, which does not lock them */
  peerDependencies: string[]
}

export interface ParsedLockfile {
  name?: string
  /** Of the root project only, not of its workspaces */
  dependencies: PackageJsonDependency[]
  packages: LockfilePackage[]
}
