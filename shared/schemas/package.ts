import * as v from 'valibot'
import validateNpmPackageName from 'validate-npm-package-name'

/**
 * Enforces only valid NPM package names
 * Accepts both new and legacy package name formats
 * Leverages 'validate-npm-package-name'
 */
export const PackageNameSchema = v.pipe(
  v.string(),
  v.nonEmpty('Package name is required'),
  v.check(input => {
    const result = validateNpmPackageName(input)
    return result.validForNewPackages || result.validForOldPackages
  }, 'Invalid package name format'),
)

/**
 * Enforces a SemVer-like pattern to prevent directory traversal or complex injection attacks
 * includes: alphanumeric, dots, underscores, dashes, and plus signs (for build metadata)
 */
export const VersionSchema = v.pipe(
  v.string(),
  v.nonEmpty('Version is required'),
  v.regex(/^[\w.+-]+$/, 'Invalid version format'),
)

/**
 *
 * Allows standard subdirectories and extensions but prevents directory traversal
 */
const FilePathSchema = v.pipe(
  v.string(),
  v.nonEmpty('File path is required'),
  v.check(input => !input.includes('..'), 'Invalid path: directory traversal not allowed'),
  v.check(input => !input.startsWith('/'), 'Invalid path: must be relative to package root'),
)

/**
 * Schema for search queries, limits length to guard against DoS attacks
 */
export const SearchQuerySchema = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(100, 'Search query is too long'),
)

/**
 * Schema for package fetching where version is not required
 */
export const PackageRouteParamsSchema = v.object({
  packageName: PackageNameSchema,
  version: v.optional(VersionSchema),
})

export const MAX_DIRECTORY_PATH_LENGTH = 512
export const MAX_DIRECTORY_PATH_SEGMENTS = 32

const DirectoryPathSchema = v.pipe(
  FilePathSchema,
  v.maxLength(MAX_DIRECTORY_PATH_LENGTH, 'Directory path is too long'),
  v.check(input => {
    const segments = input.split('/')
    return (
      segments.length <= MAX_DIRECTORY_PATH_SEGMENTS &&
      segments.every(segment => segment.length > 0 && segment !== '.')
    )
  }, 'Invalid directory path'),
)

/**
 * Schema for file tree slice query parameters (`dir` and `expand` are mutually exclusive)
 */
export const PackageFileTreeQuerySchema = v.pipe(
  v.object({
    packageName: PackageNameSchema,
    version: VersionSchema,
    dir: v.optional(DirectoryPathSchema),
    expand: v.optional(DirectoryPathSchema),
  }),
  v.check(
    input => !(input.dir && input.expand),
    'Query parameters "dir" and "expand" cannot be used together',
  ),
)

/**
 * Schema for file fetching where version and filePath are required
 */
export const PackageFileQuerySchema = v.object({
  packageName: PackageNameSchema,
  version: VersionSchema,
  filePath: FilePathSchema,
})

/**
 * Schema for version comparison (from...to range)
 */
export const PackageCompareQuerySchema = v.object({
  packageName: PackageNameSchema,
  fromVersion: VersionSchema,
  toVersion: VersionSchema,
})

/**
 * Schema for file diff between versions
 */
export const PackageFileDiffQuerySchema = v.object({
  packageName: PackageNameSchema,
  fromVersion: VersionSchema,
  toVersion: VersionSchema,
  filePath: FilePathSchema,
})
/** @public */
export type PackageCompareQuery = v.InferOutput<typeof PackageCompareQuerySchema>
/** @public */
export type PackageFileDiffQuery = v.InferOutput<typeof PackageFileDiffQuerySchema>
