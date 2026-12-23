import type { DependencyCategory } from '~/utils/tools/package-json'
import type { LockfilePackage, ParsedLockfile } from './types'
import { parsePackageSpec } from '#shared/utils/parse-package-param'
import { toPackageJsonDependency } from '~/utils/tools/package-json'
import { createPackage, getPackageIds, getRanges, lockDependency, toRecord, toText } from './utils'

interface YarnFields {
  [key: string]: string | YarnFields
}

interface YarnEntry {
  /** The `name@range` requests that are locked to this entry */
  descriptors: string[]
  fields: YarnFields
}

const FIELD_RE = /^("(?:[^"\\]|\\.)*"|[^\s:"]+):(?:\s+(\S.*))?$/

function unquote(value: string): string {
  return value.startsWith('"') ? (JSON.parse(value) as string) : value
}

function createFields(): YarnFields {
  return Object.create(null) as YarnFields
}

/** The lockfile is YAML, but a YAML parser would turn unquoted ranges like `1.0` into numbers */
function readEntries(text: string): YarnEntry[] {
  const entries: YarnEntry[] = []
  let parents: { indent: number; fields: YarnFields }[] = []

  for (const line of text.split(/\r?\n/)) {
    const content = line.trim()
    // Very long keys are written as `? key`, followed by a line with only a colon
    if (!content || content.startsWith('#') || content === ':') continue

    const indent = line.length - line.trimStart().length
    if (indent === 0) {
      const header = content.replace(/^\? /, '').replace(/:$/, '')
      const fields = createFields()
      entries.push({ descriptors: unquote(header).split(/,\s*/), fields })
      parents = [{ indent, fields }]
      continue
    }

    while (parents.length > 1 && parents.at(-1)!.indent >= indent) parents.pop()
    const parent = parents.at(-1)
    const [, key, value] = FIELD_RE.exec(content) || []
    if (!parent || !key) continue

    if (value === undefined) {
      const fields = createFields()
      parent.fields[unquote(key)] = fields
      parents.push({ indent, fields })
    } else {
      parent.fields[unquote(key)] = unquote(value)
    }
  }

  return entries
}

class DescriptorIndex {
  /** By `name@range`; null for workspaces */
  private byDescriptor = new Map<string, LockfilePackage | null>()
  private byName = new Map<string, Set<LockfilePackage | null>>()

  add(descriptors: string[], pkg: LockfilePackage | null) {
    for (const descriptor of descriptors) {
      this.byDescriptor.set(descriptor, pkg)
      const { name } = parsePackageSpec(descriptor)
      const candidates = this.byName.get(name)
      if (candidates) candidates.add(pkg)
      else this.byName.set(name, new Set([pkg]))
    }
  }

  find(name: string, ranges: string[]): LockfilePackage | null | undefined {
    for (const range of ranges) {
      const pkg = this.byDescriptor.get(`${name}@${range}`)
      if (pkg !== undefined) return pkg
    }
    // `resolutions` replace the requested range, so it may be missing from the lockfile
    const candidates = this.byName.get(name)
    return candidates?.size === 1 ? [...candidates][0] : undefined
  }
}

/** `npm:^1.0.0` -> `^1.0.0`, but keep aliases like `npm:name@^1.0.0` */
function stripDefaultProtocol(range: string) {
  return /^npm:(?!(?:@[^/]+\/)?[^@/]+@)/.test(range) ? range.slice('npm:'.length) : range
}

/** `patch:name@npm%3A1.0.0#./name.patch` -> `name@npm:1.0.0` */
function getPatchedId(reference: string) {
  const source = /^patch:([^#]+)/.exec(reference)?.[1]
  return source?.replace(/%3A/gi, ':')
}

export function parseYarnLockfile(text: string): ParsedLockfile {
  const index = new DescriptorIndex()
  const locked: { pkg: LockfilePackage; fields: YarnFields }[] = []
  let root: { name: string; fields: YarnFields } | undefined
  const patches: {
    descriptors: string[]
    patchedId: string
    pkg: LockfilePackage
    fields: YarnFields
  }[] = []

  for (const { descriptors, fields } of readEntries(text)) {
    if (descriptors[0] === '__metadata') continue

    const resolution = toText(fields.resolution) || ''
    const { name, version: reference = '' } = parsePackageSpec(resolution)

    if (reference.startsWith('workspace:')) {
      if (reference === 'workspace:.') root = { name, fields }
      index.add(descriptors, null)
      continue
    }
    const isRegistry = reference.startsWith('npm:')
    const pkg = createPackage(resolution, name, toText(fields.version), isRegistry)
    const patchedId = getPatchedId(reference)
    if (patchedId) {
      patches.push({ descriptors, patchedId, pkg, fields })
      continue
    }
    index.add(descriptors, pkg)
    locked.push({ pkg, fields })
  }

  // Patched packages are locked twice: list the patch and its source as one
  const lockedById = new Map(locked.map(({ pkg }) => [pkg.id, pkg]))
  for (const { descriptors, patchedId, pkg, fields } of patches) {
    const patched = lockedById.get(patchedId)
    index.add(descriptors, patched || pkg)
    if (!patched) locked.push({ pkg, fields })
  }

  const find = (name: string, range: string) => index.find(name, [range, `npm:${range}`])

  for (const { pkg, fields } of locked) {
    pkg.dependencies = getPackageIds(
      getRanges(fields.dependencies).map(([name, range]) => find(name, range)),
    )
  }

  function toLocked(name: string, range: string, category: DependencyCategory) {
    const dependency = toPackageJsonDependency(name, stripDefaultProtocol(range), category)
    return lockDependency(dependency, find(name, range))
  }

  // yarn.lock does not tell dev dependencies from regular ones
  const optionalMeta = toRecord(root?.fields.dependenciesMeta)
  const isOptional = (name: string) => toRecord(optionalMeta[name]).optional === 'true'

  return {
    name: root?.name,
    dependencies: [
      ...getRanges(root?.fields.dependencies).map(([name, range]) =>
        toLocked(name, range, isOptional(name) ? 'optionalDependencies' : 'dependencies'),
      ),
      ...getRanges(root?.fields.peerDependencies).map(([name, range]) =>
        toLocked(name, range, 'peerDependencies'),
      ),
    ],
    packages: locked.map(({ pkg }) => pkg),
  }
}
