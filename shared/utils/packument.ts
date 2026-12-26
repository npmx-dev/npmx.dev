import type {
  Packument,
  SlimPackument,
  SlimPackumentVersion,
  SlimVersion,
} from '#shared/types/npm-registry'
import { getTrustStatus } from 'packumeta'
import { extractInstallScriptsInfo } from '#shared/utils/install-scripts'
import { getInstallSizeComparisonVersion, normalizeLicense } from '#shared/utils/npm'
import { detectSecurityDowngradeForVersion } from '~/utils/publish-security'

/** Number of recent versions to include in initial payload */
const RECENT_VERSIONS_COUNT = 5

export function resolveRequestedVersion(
  pkg: Packument,
  requestedVersion: string | null | undefined,
  defaultToLatest: boolean,
): string | undefined {
  if (requestedVersion != null) {
    return pkg['dist-tags']?.[requestedVersion] ?? requestedVersion
  }

  return defaultToLatest ? pkg['dist-tags']?.latest : undefined
}

/**
 * Transform a full Packument into a slimmed version for client-side use.
 * Reduces payload size by:
 * - Removing readme (fetched separately)
 * - Including only: 5 most recent versions + one version per dist-tag + requested version
 * - Stripping unnecessary fields from version objects
 *
 * This runs server-side in the `/api/registry/packument` route, so the full
 * packument never has to be sent to (or parsed by) the client.
 *
 * @param pkg Full packument as returned by the npm registry
 * @param requestedVersion Version the caller wants full metadata for (optional)
 */
export function transformPackument(
  pkg: Packument,
  requestedVersion?: string | null,
  options: { defaultToLatest?: boolean } = {},
): SlimPackument {
  const resolvedRequestedVersion = resolveRequestedVersion(
    pkg,
    requestedVersion,
    options.defaultToLatest !== false,
  )

  // Get versions pointed to by dist-tags
  const distTagVersions = new Set(Object.values(pkg['dist-tags'] ?? {}))

  // Get 5 most recent versions by publish time
  const recentVersions = Object.keys(pkg.versions)
    .filter(v => pkg.time[v])
    .sort((a, b) => {
      const timeA = pkg.time[a]
      const timeB = pkg.time[b]
      if (!timeA || !timeB) return 0
      return Date.parse(timeB) - Date.parse(timeA)
    })
    .slice(0, RECENT_VERSIONS_COUNT)

  // Combine: recent versions + dist-tag versions + requested version (deduplicated)
  const includedVersions = new Set([...recentVersions, ...distTagVersions])

  // Add the requested version if it exists in the package
  if (resolvedRequestedVersion && pkg.versions[resolvedRequestedVersion]) {
    includedVersions.add(resolvedRequestedVersion)
  }

  // Computed from the full version history so only the small result is serialized.
  const securityVersionEntries = Object.entries(pkg.versions).map(([version, metadata]) => ({
    version,
    time: pkg.time[version],
    trustStatus: getTrustStatus(metadata),
    deprecated: metadata.deprecated,
  }))
  const publishSecurityDowngrade = resolvedRequestedVersion
    ? detectSecurityDowngradeForVersion(securityVersionEntries, resolvedRequestedVersion)
    : null

  // Build filtered versions object with install scripts info per version
  const filteredVersions: Record<string, SlimVersion> = {}
  let versionData: SlimPackumentVersion | null = null
  for (const v of includedVersions) {
    const version = pkg.versions[v]
    if (version) {
      const versionLicense = normalizeLicense(version.license)
      if (version.version === resolvedRequestedVersion) {
        // Strip readme from each version, extract install scripts info
        const { readme: _readme, scripts, ...slimVersion } = version

        // Extract install scripts info (which scripts exist + npx deps)
        const installScripts = scripts ? extractInstallScriptsInfo(scripts) : null
        versionData = {
          ...slimVersion,
          license: versionLicense,
          installScripts: installScripts ?? undefined,
        }
      }

      filteredVersions[v] = {
        trustStatus: getTrustStatus(version),
        version: version.version,
        deprecated: version.deprecated,
        tags: version.tags as string[],
        license: versionLicense,
        type: typeof version.type === 'string' ? version.type : undefined,
      }
    }
  }

  // Build filtered time object (only for included versions + metadata)
  const filteredTime: Record<string, string> = {}
  if (pkg.time.modified) filteredTime.modified = pkg.time.modified
  if (pkg.time.created) filteredTime.created = pkg.time.created
  for (const v of includedVersions) {
    if (pkg.time[v]) filteredTime[v] = pkg.time[v]
  }

  // The size warning compares against the previous version in the package's
  // full history, so pass the selection explicitly and make sure its publish
  // time is present in the slim payload.
  const installSizeComparisonVersion = requestedVersion
    ? getInstallSizeComparisonVersion(
        Object.keys(pkg.versions).filter(v => pkg.time[v]),
        requestedVersion,
      )
    : null
  if (installSizeComparisonVersion && pkg.time[installSizeComparisonVersion]) {
    filteredTime[installSizeComparisonVersion] = pkg.time[installSizeComparisonVersion]
  }

  // Normalize license field
  const license = normalizeLicense(resolvedRequestedVersion ? versionData?.license : pkg.license)

  // Extract storybook field from the requested version (custom package.json field)
  const requestedPkgVersion = resolvedRequestedVersion
    ? pkg.versions[resolvedRequestedVersion]
    : null
  const rawStorybook = requestedPkgVersion?.storybook
  const storybook =
    rawStorybook && typeof rawStorybook === 'object' && 'url' in rawStorybook
      ? ({ url: rawStorybook.url } as { url: string })
      : undefined

  return {
    // oxlint-disable-next-line eslint/no-underscore-dangle
    '_id': pkg._id,
    // oxlint-disable-next-line eslint/no-underscore-dangle
    '_rev': pkg._rev,
    'name': pkg.name,
    'description': pkg.description,
    'dist-tags': pkg['dist-tags'],
    'time': filteredTime,
    'maintainers': pkg.maintainers,
    'author': pkg.author,
    'license': license,
    'homepage': pkg.homepage,
    'keywords': pkg.keywords,
    'repository': pkg.repository,
    'bugs': pkg.bugs,
    ...(storybook && { storybook }),
    'requestedVersion': versionData,
    'versions': filteredVersions,
    'publishSecurityDowngrade': publishSecurityDowngrade,
    'installSizeComparisonVersion': installSizeComparisonVersion,
  }
}
