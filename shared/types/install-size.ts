export interface DependencySize {
  name: string
  version: string
  size: number
  tarballUrl: string
  /** True if this is an optional dependency */
  optional?: boolean
}

export interface InstallSizeResult {
  /** Package name */
  package: string
  /** Package version */
  version: string
  /** Unpacked size of the package itself (bytes) */
  selfSize: number
  /** Compressed download size of the package itself (bytes) */
  tarballSize?: number
  /** Total unpacked size including all dependencies (bytes) */
  totalSize: number
  /** Number of dependencies (including transitive) */
  dependencyCount: number
  /** Breakdown of dependency sizes */
  dependencies: DependencySize[]
}
