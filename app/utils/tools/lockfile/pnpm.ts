import type { DependencyCategory } from '~/utils/tools/package-json'
import type { LockfilePackage, ParsedLockfile } from './types'
import { parseYAML } from 'confbox/yaml'
import { parsePackageSpec } from '#shared/utils/parse-package-param'
import { toPackageJsonDependency } from '~/utils/tools/package-json'
import { createPackage, getPackageIds, getRanges, lockDependency, toRecord, toText } from './utils'

// pnpm does not have a section for the peer dependencies of a project
const PROJECT_CATEGORIES: DependencyCategory[] = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
]

/** Remove the `(peer@1.0.0)` and `(patch_hash=…)` suffixes */
function stripSuffix(key: string) {
  return key.split('(', 1)[0]!
}

/**
 * Package keys by lockfile version:
 * `/name/1.0.0_peer@1.0.0` (5), `/name@1.0.0(peer@1.0.0)` (6) or `name@1.0.0(peer@1.0.0)` (9)
 */
function parsePackageKey(key: string, formatVersion: number) {
  const spec = stripSuffix(key).replace(/^\//, '')
  if (formatVersion >= 6) return parsePackageSpec(spec)

  const versionIndex = spec.lastIndexOf('/')
  return {
    name: spec.slice(0, Math.max(0, versionIndex)),
    version: spec.slice(versionIndex + 1).split('_', 1)[0],
  }
}

export function parsePnpmLockfile(text: string): ParsedLockfile {
  // pnpm can lock its own version and config dependencies in a separate, preceding document
  const data = toRecord(parseYAML(text.split(/^---$/m).at(-1)!))
  const formatVersion = Number.parseFloat(String(data.lockfileVersion))

  const metadata = toRecord(data.packages)
  // v9 moved the dependencies from `packages` to `snapshots`
  const entries = formatVersion >= 9 ? toRecord(data.snapshots) : metadata

  function getMetadata(key: string) {
    return toRecord(metadata[formatVersion >= 9 ? stripSuffix(key) : key])
  }

  const packages = new Map<string, LockfilePackage>()
  for (const key of Object.keys(entries)) {
    const meta = getMetadata(key)
    const parsed = parsePackageKey(key, formatVersion)
    const name = toText(meta.name) || parsed.name
    const isRegistryKey =
      formatVersion >= 9 ? !/[/:]/.test(parsed.version || '') : key.startsWith('/')

    const version = toText(meta.version) || (isRegistryKey ? parsed.version || null : null)
    packages.set(key, createPackage(key, name, version, isRegistryKey))
  }

  /** References are a version with suffixes, or a full key for aliases and non-registry packages */
  function resolve(name: string, reference: string) {
    return (
      packages.get(`${name}@${reference}`) ||
      packages.get(reference) ||
      packages.get(`/${name}@${reference}`) ||
      packages.get(`/${name}/${reference}`)
    )
  }

  for (const pkg of packages.values()) {
    const entry = toRecord(entries[pkg.id])
    const references = [...getRanges(entry.dependencies), ...getRanges(entry.optionalDependencies)]
    // `dependencies` include the installed peers, only the metadata tells them apart
    const { peerDependencies, peerDependenciesMeta } = getMetadata(pkg.id)
    const peers = toRecord(peerDependencies)
    const peersMeta = toRecord(peerDependenciesMeta)
    const isPeer = (name: string) => Object.hasOwn(peers, name) || Object.hasOwn(peersMeta, name)
    const resolveAll = (all: typeof references) =>
      getPackageIds(all.map(([name, reference]) => resolve(name, reference)))

    pkg.dependencies = resolveAll(references.filter(([name]) => !isPeer(name)))
    pkg.peerDependencies = resolveAll(
      references.filter(([name]) => isPeer(name) && !toRecord(peersMeta[name]).optional),
    )
  }

  // Before v9, projects without workspaces have no `importers`
  const root = toRecord(data.importers ? toRecord(data.importers)['.'] : data)
  const specifiers = toRecord(root.specifiers)

  const dependencies = PROJECT_CATEGORIES.flatMap(category =>
    Object.entries(toRecord(root[category])).map(([name, locked]) => {
      // v5 has plain references, with the ranges in `specifiers`
      const reference = toText(locked) || toText(toRecord(locked).version) || ''
      const range = toText(toRecord(locked).specifier) || toText(specifiers[name]) || reference
      return lockDependency(
        toPackageJsonDependency(name, range, category),
        reference.startsWith('link:') ? null : resolve(name, reference),
      )
    }),
  )

  return { dependencies, packages: [...packages.values()] }
}
