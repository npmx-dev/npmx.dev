import type { PackumentVersion } from '#shared/types/npm-registry'
import type {
  DepFlag,
  DepRegistry,
  DepSectionId,
  PackageDependencyItem,
  PackageDependencySection,
} from '#shared/types/package-dependencies'
import { parsePackageSpec } from '#shared/utils/parse-package-param'

const SECTION_ORDER: DepSectionId[] = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
  'bundledDependencies',
]

export function inferDependencyRegistry(name: string, range: string): DepRegistry {
  if (name.startsWith('@jsr/')) return 'jsr'
  if (range.startsWith('jsr:') || range.startsWith('npm:@jsr/')) return 'jsr'
  return 'npm'
}

export interface DependencySpec {
  name: string
  version: string
}

export interface PackageDependencyData {
  sections: PackageDependencySection[]
  allItems: PackageDependencyItem[]
  normalizedDependencies: Record<string, DependencySpec> | undefined
}

function parseProtocolRange(key: string, rawRange: string): { packageName: string; range: string } {
  if (rawRange.startsWith('npm:') || rawRange.startsWith('jsr:')) {
    const parsed = parsePackageSpec(rawRange)
    if (parsed.version !== undefined) {
      return {
        packageName: parsed.name,
        range: parsed.version,
      }
    }
    if (/^[\^~><=0-9]/.test(parsed.name)) {
      return {
        packageName: key,
        range: rawRange,
      }
    }
    return {
      packageName: parsed.name,
      range: '*',
    }
  }
  return {
    packageName: key,
    range: rawRange,
  }
}

export function normalizeDependencies(
  record: Record<string, string> | undefined,
): Record<string, DependencySpec> {
  if (!record) return {}
  const normalized: Record<string, DependencySpec> = {}
  for (const [key, rawRange] of Object.entries(record)) {
    const { packageName, range } = parseProtocolRange(key, rawRange)
    normalized[key] = {
      name: packageName,
      version: range,
    }
  }
  return normalized
}

function entriesToItems(
  record: Record<string, string> | undefined,
  bundledSet: Set<string>,
  extraFlags?: (name: string) => DepFlag[],
): PackageDependencyItem[] {
  if (!record) return []

  return Object.entries(record)
    .map(([name, rawRange]) => {
      const flags: DepFlag[] = [...(extraFlags?.(name) ?? [])]
      if (bundledSet.has(name) && !flags.includes('bundled')) flags.push('bundled')
      return createDependencyItem(name, rawRange, flags)
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

function createDependencyItem(
  name: string,
  rawRange: string,
  flags: DepFlag[],
): PackageDependencyItem {
  const { packageName, range } = parseProtocolRange(name, rawRange)
  return {
    name,
    packageName,
    range,
    registry: inferDependencyRegistry(name, rawRange),
    flags,
  }
}

export function getDependencySpecKey(
  item: Pick<PackageDependencyItem, 'name' | 'packageName' | 'range'>,
): string {
  return `${item.name}:${item.packageName}@${item.range}`
}

function mergeDependencyItems(
  mergedBySpec: Map<string, PackageDependencyItem>,
  items: PackageDependencyItem[],
): void {
  for (const item of items) {
    const key = getDependencySpecKey(item)
    const existing = mergedBySpec.get(key)
    if (!existing) {
      mergedBySpec.set(key, { ...item, flags: [...item.flags] })
      continue
    }
    for (const flag of item.flags) {
      if (!existing.flags.includes(flag)) existing.flags.push(flag)
    }
  }
}

export function getPackageDependencyData(
  version: Partial<PackumentVersion> | null | undefined,
  activeSectionIds: readonly DepSectionId[] = [],
): PackageDependencyData {
  if (!version) return { sections: [], allItems: [], normalizedDependencies: undefined }

  const bundledDeps = Array.isArray(version.bundledDependencies)
    ? version.bundledDependencies
    : typeof version.bundledDependencies === 'boolean' && version.bundledDependencies
      ? Object.keys(version.dependencies ?? {})
      : []
  const bundledSet = new Set(bundledDeps)
  const activeSectionSet = new Set(activeSectionIds)
  const mergedBySpec = new Map<string, PackageDependencyItem>()
  const normalizedDependencies: Record<string, DependencySpec> = {}

  const sections: PackageDependencySection[] = []
  const addSection = (
    id: DepSectionId,
    record: Record<string, string> | undefined,
    extraFlags?: (name: string) => DepFlag[],
  ): void => {
    const items = entriesToItems(record, bundledSet, extraFlags)
    sections.push({ id, items })
    for (const item of items) {
      normalizedDependencies[getDependencySpecKey(item)] = {
        name: item.packageName,
        version: item.range,
      }
    }
    if (activeSectionSet.has(id)) mergeDependencyItems(mergedBySpec, items)
  }

  addSection('dependencies', version.dependencies)
  addSection('devDependencies', version.devDependencies, () => ['dev'])
  addSection('peerDependencies', version.peerDependencies, name => {
    const flags: DepFlag[] = ['peer']
    if (version.peerDependenciesMeta?.[name]?.optional) flags.push('optional')
    return flags
  })
  addSection('optionalDependencies', version.optionalDependencies, () => ['optional'])

  const bundledOnly = bundledDeps
    .filter(name => {
      const inOther =
        name in (version.dependencies ?? {}) ||
        name in (version.devDependencies ?? {}) ||
        name in (version.peerDependencies ?? {}) ||
        name in (version.optionalDependencies ?? {})
      return !inOther
    })
    .map(name => createDependencyItem(name, version.dependencies?.[name] ?? '*', ['bundled']))
    .sort((a, b) => a.name.localeCompare(b.name))

  if (bundledOnly.length > 0) {
    const section = {
      id: 'bundledDependencies',
      items: bundledOnly,
    } satisfies PackageDependencySection
    sections.push(section)
    for (const item of section.items) {
      normalizedDependencies[getDependencySpecKey(item)] = {
        name: item.packageName,
        version: item.range,
      }
    }
    if (activeSectionSet.has(section.id)) mergeDependencyItems(mergedBySpec, section.items)
  }

  return {
    sections: sections
      .filter(section => section.items.length > 0)
      .sort((a, b) => SECTION_ORDER.indexOf(a.id) - SECTION_ORDER.indexOf(b.id)),
    allItems: Array.from(mergedBySpec.values()),
    normalizedDependencies,
  }
}

export function hasPackageDependencies(
  version: Partial<PackumentVersion> | null | undefined,
): boolean {
  return getPackageDependencyData(version).sections.length > 0
}

export function getDefaultDependencySection(
  sections: PackageDependencySection[],
): DepSectionId | null {
  return sections[0]?.id ?? null
}

export function isDepSectionId(value: string): value is DepSectionId {
  return SECTION_ORDER.includes(value as DepSectionId)
}
