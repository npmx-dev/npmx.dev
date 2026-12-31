/**
 * npm Registry API Types
 * Custom types for search and download APIs (not covered by @npm/types).
 *
 * @see https://github.com/npm/types
 * @see https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md
 */

import type {
  Packument as PackumentWithoutLicenseObjects,
  PackumentVersion as PackumentVersionWithoutAttestations,
  Contact,
} from '@npm/types'
import type { TrustLevelName, TrustStatus } from 'packumeta'
import type { ReadmeResponse } from './readme'

// Re-export official npm types for packument/manifest

type NpmTrustedPublisherEvidence = NpmSearchTrustedPublisher | NpmTrustedPublisher | true

export interface PackumentVersion extends PackumentVersionWithoutAttestations {
  _npmUser?: Contact & {
    trustedPublisher?: NpmTrustedPublisherEvidence
    /** Present when the version was released through staged publishing. */
    approver?: Contact
  }
  dist: PackumentVersionWithoutAttestations['dist'] & { attestations?: NpmVersionAttestations }
}

export type PackumentLicense = string | { type: string; url?: string }

export type Packument = Omit<PackumentWithoutLicenseObjects, 'license' | 'versions'> & {
  // Fix for license field being incorrectly typed in @npm/types
  // TODO: Remove this type override when @npm/types fixes the license field typing
  license?: PackumentLicense
  versions: Record<string, PackumentVersion>
}

/**
 * Abbreviated ("install") packument returned by the registry when requesting
 * `Accept: application/vnd.npm.install-v1+json` — the much smaller document `npm install`
 * consumes. It carries only install-relevant fields (versions, dist-tags, dependencies,
 * os/cpu, dist, deprecated) and omits `time`, `readme`, `license`, `repository`, maintainers.
 *
 * Note: the registry omits `libc` from this document even though the full packument has it,
 * so it must be fetched separately when needed (see `fetchNpmPackageVersionLibc`).
 */
export interface AbbreviatedPackument {
  'name': string
  'dist-tags'?: Record<string, string>
  'modified'?: string
  'versions': Record<string, AbbreviatedPackumentVersion>
}

export interface AbbreviatedPackumentVersion {
  name?: string
  version: string
  dependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  os?: string[]
  cpu?: string[]
  libc?: string[]
  deprecated?: string
  dist?: {
    tarball?: string
    unpackedSize?: number
    [key: string]: unknown
  }
}

/** Install scripts info (preinstall, install, postinstall) */
export interface InstallScriptsInfo {
  scripts: ('preinstall' | 'install' | 'postinstall')[]
  content: Record<string, string>
  npxDependencies: Record<string, string>
}

/** PackumentVersion with additional install scripts info */
export type SlimPackumentVersion = PackumentVersion & {
  installScripts?: InstallScriptsInfo
}

export type SlimVersion = Pick<SlimPackumentVersion, 'version' | 'deprecated' | 'tags'> & {
  trustStatus?: TrustStatus
  license?: string
  /** Package type field — "module" indicates ESM */
  type?: string
}

/**
 * Slimmed down Packument for client-side use.
 * Strips unnecessary fields to reduce payload size.
 * - readme removed (fetched separately)
 * - versions limited to dist-tag versions only
 * - time limited to dist-tag versions
 */
export interface SlimPackument {
  '_id': string
  '_rev'?: string
  'name': string
  'description'?: string
  'dist-tags': { latest?: string } & Record<string, string>
  /**
   * Timestamps for package versions.
   *
   * **IMPORTANT**: Use `time[version]` to get the publish date of a specific version.
   *
   * **DO NOT use `time.modified`** - it can be updated by metadata changes (e.g., maintainer
   * additions/removals) without any code being published, making it misleading for users
   * trying to assess package maintenance activity.
   *
   * - `time[version]` - When that specific version was published (use this!)
   * - `time.created` - When the package was first created
   * - `time.modified` - Last metadata change (misleading - avoid using)
   */
  'time': { modified?: string; created?: string } & Record<string, string>
  'maintainers'?: NpmPerson[]
  'author'?: NpmPerson
  'license'?: string
  'homepage'?: string
  'keywords'?: string[]
  'repository'?: { type?: string; url?: string; directory?: string } | string
  'bugs'?: { url?: string; email?: string }
  'storybook'?: { url: string }
  /** current version */
  'requestedVersion': SlimPackumentVersion | null
  /** Only includes dist-tag versions (with installScripts info added per version) */
  'versions': Record<string, SlimVersion>
  /**
   * Publish security downgrade for the requested version, or `null`.
   * Computed server-side so the payload only carries the small result, not the full version history.
   */
  'publishSecurityDowngrade'?: PublishSecurityDowngrade | null
  /**
   * Version the install size warning compares against for the requested version,
   * or `null` when there is no baseline. Computed server-side from the full
   * version history so the selected baseline is preserved in the slim payload.
   */
  'installSizeComparisonVersion'?: string | null
}

/**
 * A publish-security downgrade detected for a specific viewed version.
 */
export interface PublishSecurityDowngrade {
  downgradedVersion: string
  downgradedPublishedAt?: string
  downgradedTrustLevel: TrustLevelName
  /** Whether the downgraded version was still published via trusted publishing (OIDC) */
  downgradedTrustedPublisher: boolean
  /** Recommended trusted version within the same major, if one exists */
  trustedVersion?: string
  trustedPublishedAt?: string
  trustedTrustLevel: TrustLevelName
}

/**
 * Lightweight version info for the version list
 */
export interface PackageVersionInfo {
  version: string
  time?: string
  trustStatus?: TrustStatus
  deprecated?: string
}

/**
 * Person/contact type extracted from @npm/types Contact interface
 * Used for maintainers, authors, publishers
 */
interface NpmPerson {
  name?: string
  email?: string
  url?: string
  username?: string
}

/**
 * Search API response
 * Returned by GET /-/v1/search
 * Note: Not covered by @npm/types (see https://github.com/npm/types/issues/28)
 */
export interface NpmSearchResponse {
  isStale: boolean
  objects: NpmSearchResult[]
  total: number
  time: string
}

export interface NpmSearchResult {
  package: NpmSearchPackage
  searchScore?: number
  /** Download counts (weekly/monthly) */
  downloads?: {
    weekly?: number
    monthly?: number
  }
  /** Number of dependents */
  dependents?: string
  /** Last updated timestamp (ISO 8601) */
  updated?: string
  flags?: {
    unstable?: boolean
    insecure?: number
  }
}

/**
 * Trusted publisher info from search API
 * Present when package was published via OIDC (e.g., GitHub Actions)
 */
interface NpmSearchTrustedPublisher {
  /** OIDC provider identifier (e.g., "github", "gitlab") */
  id: string
  /** OIDC config ID */
  oidcConfigId?: string
}

/**
 * Publisher info with optional trusted publisher and actor details
 */
interface NpmSearchPublisher extends NpmPerson {
  /** Trusted publisher info (present if published via OIDC) */
  trustedPublisher?: NpmSearchTrustedPublisher
  /** Actor who triggered the publish (for trusted publishing) */
  actor?: {
    name: string
    type: 'user' | 'team'
    email?: string
  }
}

interface NpmSearchPackage {
  name: string
  scope?: string
  version: string
  description?: string
  keywords?: string[]
  date: string
  links: {
    npm?: string
    homepage?: string
    repository?: string
    bugs?: string
  }
  author?: NpmPerson
  publisher?: NpmSearchPublisher
  maintainers?: NpmPerson[]
  license?: string
  /** Algolia-only: package is an npm-owned security-holder takedown */
  isSecurityHeld?: boolean
  deprecated?: boolean | string
}

/**
 * Attestations/provenance info on package version dist
 * Present when package was published with provenance
 * Note: Not covered by @npm/types
 */
interface NpmVersionAttestations {
  /** URL to fetch full attestation details */
  url: string
  /** Provenance info */
  provenance: {
    /** SLSA predicate type URL */
    predicateType: string
  }
}

/**
 * Extended dist info that may include attestations
 * The base PackumentVersion.dist doesn't include attestations
 */
export interface NpmVersionDist {
  shasum: string
  tarball: string
  integrity?: string
  fileCount?: number
  unpackedSize?: number
  signatures?: Array<{
    keyid: string
    sig: string
  }>
  /** Attestations/provenance (present if published with provenance) */
  attestations?: NpmVersionAttestations
}

/**
 * Parsed provenance details for display (from attestation bundle SLSA predicate).
 * Used by the provenance API and PackageProvenanceSection.
 */
export interface ProvenanceDetails {
  /** Provider ID (e.g. "github", "gitlab") */
  provider: string
  /** Human-readable provider label (e.g. "GitHub Actions") */
  providerLabel: string
  /** Link to build run summary (e.g. GitHub Actions run URL) */
  buildSummaryUrl?: string
  /** Link to source commit in repository */
  sourceCommitUrl?: string
  /** Source commit SHA (short or full) */
  sourceCommitSha?: string
  /** Link to workflow/build config file in repo */
  buildFileUrl?: string
  /** Workflow path (e.g. ".github/workflows/release.yml") */
  buildFilePath?: string
  /** Link to transparency log entry (e.g. Sigstore search) */
  publicLedgerUrl?: string
}

/**
 * Download counts API response
 * From https://api.npmjs.org/downloads/
 * Note: Not covered by @npm/types
 */
export interface NpmDownloadCount {
  downloads: number
  start: string
  end: string
  package: string
}

/**
 * Trusted Publishing types
 * Note: Not covered by @npm/types
 */
interface NpmTrustedPublisher {
  type: 'github-actions' | 'gitlab-ci'
  // GitHub Actions specific
  repository?: string
  workflow?: string
  environment?: string
  // GitLab CI specific
  namespace?: string
  project?: string
  ciConfigPath?: string
}

/**
 * jsDelivr API Types
 * Used for package file browsing
 */

/**
 * Response from jsDelivr package API (nested structure)
 * GET https://data.jsdelivr.com/v1/packages/npm/{package}@{version}
 */
export interface JsDelivrPackageResponse {
  type: 'npm'
  name: string
  version: string
  /** Default entry point file */
  default: string | null
  /** Nested file tree */
  files: JsDelivrFileNode[]
}

/**
 * A file or directory node from jsDelivr API
 */
export interface JsDelivrFileNode {
  type: 'file' | 'directory'
  name: string
  /** File hash (only for files) */
  hash?: string
  /** File size in bytes (only for files) */
  size?: number
  /** Child nodes (only for directories) */
  files?: JsDelivrFileNode[]
}

/**
 * Tree node for package file browser
 */
export interface PackageFileTree {
  /** File or directory name */
  name: string
  /** Full path from package root */
  path: string
  /** Node type */
  type: 'file' | 'directory'
  /** File hash (only for files) */
  hash?: string
  /** Node size in bytes (file size or recursive directory total) */
  size?: number
  /** Child nodes (only for directories; undefined when not yet loaded) */
  children?: PackageFileTree[]
}

/**
 * Compact tree node returned by `/api/registry/files/**`.
 * `path` is omitted on the wire and reconstructed from tree position on the client.
 */
export interface PackageFileTreeWireNode {
  /** File or directory name */
  name: string
  /** Optional full path; omitted on the wire by `/api/registry/files/**` */
  path?: string
  /** Node type */
  type: 'file' | 'directory'
  /** Node size in bytes (file size or recursive directory total) */
  size?: number
  /** Child nodes (only for directories; omitted when not yet loaded) */
  children?: PackageFileTreeWireNode[]
}

/**
 * Response from file tree API
 */
export interface PackageFileTreeResponse {
  package: string
  version: string
  default?: string
  tree: PackageFileTree[]
}

/**
 * Wire response from `/api/registry/files/**`
 */
export interface PackageFileTreeWireResponse {
  package: string
  version: string
  default?: string
  tree: PackageFileTreeWireNode[]
}

/**
 * Response from file content API
 */
export interface PackageFileContentResponse {
  package: string
  version: string
  path: string
  language: string
  contentType: string | null
  content: string
  html: string
  lines: number
  markdownHtml?: ReadmeResponse
}

/**
 * Lightweight package metadata returned by /api/registry/package-meta/.
 * Contains only the fields needed for search result cards, extracted
 * server-side from the full packument + downloads API.
 */
export interface PackageMetaResponse {
  name: string
  version: string
  description?: string
  keywords?: string[]
  license?: string
  date: string
  links: {
    npm: string
    homepage?: string
    repository?: string
    bugs?: string
  }
  author?: NpmPerson
  maintainers?: NpmPerson[]
  weeklyDownloads?: number
  repositoryStars?: number | null
  deprecated?: boolean | string
}
