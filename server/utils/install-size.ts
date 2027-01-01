import { defineCachedFunction } from 'nitro/cache'

export function parseFrozenHistory(value: unknown): boolean {
  return value === 'true'
}

async function getTarballSize(tarballUrl: string): Promise<number | undefined> {
  try {
    const url = new URL(tarballUrl)
    if (url.origin !== NPM_REGISTRY) return

    const response = await fetch(url.href, {
      headers: { Range: 'bytes=0-0' },
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    })
    await response.body?.cancel()

    let length: string | undefined
    if (response.status === 206) {
      length = /^bytes 0-0\/(\d+)$/i.exec(response.headers.get('content-range') ?? '')?.[1]
      if (Number(length) === 0) return
    } else if (response.status === 200) {
      length = response.headers.get('content-length') ?? undefined
    }
    if (!length || !/^\d+$/.test(length)) return
    const size = Number(length)
    return Number.isSafeInteger(size) ? size : undefined
  } catch {
    // Registry metadata is optional for the unpacked-size calculation.
    return undefined
  }
}

async function calculateInstallSizeUncached(
  name: string,
  version: string,
  before?: number,
): Promise<InstallSizeResult> {
  const resolved = await resolveDependencyTree(name, version, { before })

  // Separate self from dependencies
  const selfKey = `${name}@${version}`
  const selfEntry = resolved.get(selfKey)
  const selfSize = selfEntry?.size ?? 0

  let tarballUrl = selfEntry?.tarballUrl
  if (!selfEntry) {
    // Platform filtering can exclude the root even though its archive is available.
    const packument = await fetchNpmPackageAbbreviated(name).catch(() => undefined)
    tarballUrl = packument?.versions[version]?.dist?.tarball
  }
  const tarballSize = tarballUrl ? await getTarballSize(tarballUrl) : undefined

  // Build dependencies list (excluding self)
  const dependencies: DependencySize[] = []
  let totalSize = selfSize
  let dependencyCount = 0

  for (const [key, dep] of resolved) {
    if (key === selfKey) continue

    dependencies.push({
      name: dep.name,
      version: dep.version,
      size: dep.size,
      tarballUrl: dep.tarballUrl,
      optional: dep.optional || undefined,
    })
    totalSize += dep.size
    dependencyCount++
  }

  // Sort by size descending
  dependencies.sort((a, b) => b.size - a.size)

  return {
    package: name,
    version,
    selfSize,
    ...(tarballSize !== undefined && { tarballSize }),
    totalSize,
    dependencyCount,
    dependencies,
  }
}

/** Install size resolved against the registry as it is right now. */
const calculateCurrentInstallSize = defineCachedFunction(calculateInstallSizeUncached, {
  // Cache for 1 hour - dependency resolutions can change with new releases
  maxAge: CACHE_MAX_AGE_ONE_HOUR,
  swr: true,
  name: 'install-size',
  getKey: (name: string, version: string) => `${name}@${version}`,
})

/**
 * Install size resolved as of a past timestamp. Use a longer cache key because
 * these results are effectively immutable.
 * We could use something even longer, like one year, but one day allows us to
 * easily refresh the cache if there is some mistake in our logic :)
 */
const calculateHistoricalInstallSize = defineCachedFunction(calculateInstallSizeUncached, {
  maxAge: CACHE_MAX_AGE_ONE_DAY,
  swr: true,
  name: 'install-size-history',
  getKey: (name: string, version: string, before?: number) => `v1:${name}@${version}:${before}`,
})

/**
 * Calculate the total install size for a package.
 *
 * Pass the `before` from `getDependenciesResolutionLimit()` to get the size of
 * an older package version using versions of dependencies that were available
 * at that time.
 */
export function calculateInstallSize(
  name: string,
  version: string,
  before?: number,
): Promise<InstallSizeResult> {
  return before === undefined
    ? calculateCurrentInstallSize(name, version)
    : calculateHistoricalInstallSize(name, version, before)
}
