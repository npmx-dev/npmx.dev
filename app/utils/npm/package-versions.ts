import type { PackageVersionsInfo } from 'fast-npm-meta'
import { getVersionsBatch } from 'fast-npm-meta'

const BATCH_SIZE = 50

/** Fetch the versions and dist-tags of many packages, keyed by name. Unknown packages are omitted. */
export async function fetchPackageVersions(
  names: Iterable<string>,
): Promise<Map<string, PackageVersionsInfo>> {
  const uniqueNames = [...new Set(names)]
  const batches: string[][] = []
  for (let i = 0; i < uniqueNames.length; i += BATCH_SIZE) {
    batches.push(uniqueNames.slice(i, i + BATCH_SIZE))
  }

  const results = await Promise.all(batches.map(batch => getVersionsBatch(batch, { throw: false })))

  const versions = new Map<string, PackageVersionsInfo>()
  for (const data of results.flat()) {
    if (!('error' in data)) versions.set(data.name, data)
  }
  return versions
}
