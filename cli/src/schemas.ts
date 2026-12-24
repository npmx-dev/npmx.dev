import * as v from 'valibot'
import validateNpmPackageName from 'validate-npm-package-name'

// Validation pattern for npm usernames/org names
// These follow similar rules: lowercase alphanumeric with hyphens, can't start/end with hyphen
const NPM_USERNAME_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i

// ============================================================================
// Base Schemas
// ============================================================================

/**
 * Validates an npm package name using the official npm validation package
 * Accepts both new and legacy package name formats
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
 * Validates an npm package name for new packages only
 * Stricter than PackageNameSchema - rejects legacy formats (uppercase, etc.)
 * @internal
 */
export const NewPackageNameSchema = v.pipe(
  v.string(),
  v.nonEmpty('Package name is required'),
  v.check(input => {
    const result = validateNpmPackageName(input)
    return result.validForNewPackages === true
  }, 'Invalid package name format. New packages must be lowercase and follow npm naming conventions.'),
)

/**
 * Validates an npm username
 * Must be alphanumeric with hyphens, max 50 chars, can't start/end with hyphen
 */
export const UsernameSchema = v.pipe(
  v.string(),
  v.nonEmpty('Username is required'),
  v.maxLength(50, 'Username is too long'),
  v.regex(NPM_USERNAME_RE, 'Invalid username format'),
)

/**
 * Validates an npm org name (without the @ prefix)
 * Same rules as username
 */
export const OrgNameSchema = v.pipe(
  v.string(),
  v.nonEmpty('Org name is required'),
  v.maxLength(50, 'Org name is too long'),
  v.regex(NPM_USERNAME_RE, 'Invalid org name format'),
)

/**
 * Validates a scope:team format (e.g., @myorg:developers)
 */
export const ScopeTeamSchema = v.pipe(
  v.string(),
  v.nonEmpty('Scope:team is required'),
  v.maxLength(100, 'Scope:team is too long'),
  v.check(input => {
    const match = input.match(/^@([^:]+):(.+)$/)
    if (!match) return false
    const [, scope, team] = match
    if (!scope || !NPM_USERNAME_RE.test(scope)) return false
    if (!team || !NPM_USERNAME_RE.test(team)) return false
    return true
  }, 'Invalid scope:team format. Expected @scope:team'),
)

/**
 * Validates org roles
 * @internal
 */
export const OrgRoleSchema = v.picklist(
  ['developer', 'admin', 'owner'],
  'Invalid role. Must be developer, admin, or owner',
)

/**
 * Validates access permissions
 * @internal
 */
export const PermissionSchema = v.picklist(
  ['read-only', 'read-write'],
  'Invalid permission. Must be read-only or read-write',
)

/**
 * Validates operation types
 */
export const OperationTypeSchema = v.picklist([
  'org:add-user',
  'org:rm-user',
  'org:set-role',
  'team:create',
  'team:destroy',
  'team:add-user',
  'team:rm-user',
  'access:grant',
  'access:revoke',
  'owner:add',
  'owner:rm',
  'package:init',
  'trust:github',
  'trust:gitlab',
  'trust:circleci',
  'trust:revoke',
])

/**
 * Validates OTP (6-digit code)
 * @internal
 */
export const OtpSchema = v.optional(
  v.pipe(v.string(), v.regex(/^\d{6}$/, 'OTP must be a 6-digit code')),
)

/**
 * Validates a hex token (like session tokens and operation IDs)
 * @internal
 */
export const HexTokenSchema = v.pipe(
  v.string(),
  v.nonEmpty('Token is required'),
  v.regex(/^[a-f0-9]+$/i, 'Invalid token format'),
)

/**
 * Validates operation ID (16-char hex)
 */
export const OperationIdSchema = v.pipe(
  v.string(),
  v.nonEmpty('Operation ID is required'),
  v.regex(/^[a-f0-9]{16}$/i, 'Invalid operation ID format'),
)

// ============================================================================
// Request Body Schemas
// ============================================================================

/**
 * Schema for /connect request body
 */
export const ConnectBodySchema = v.object({
  token: HexTokenSchema,
})

/**
 * Schema for /execute request body.
 * - `otp`: optional 6-digit OTP code for 2FA
 * - `interactive`: when true, commands run via a real PTY (node-pty) instead of execFile, so npm's OTP handler can activate.
 * - `openUrls`: when true (default), npm opens auth URLs in the user's browser automatically. When false, URLs are suppressed on the connector side and only returned in the response / exposed in /state
 */
export const ExecuteBodySchema = v.object({
  otp: OtpSchema,
  interactive: v.optional(v.boolean()),
  openUrls: v.optional(v.boolean()),
})

/**
 * Schema for operation params based on type
 * Validates the params object for each operation type
 */
const OperationParamsSchema = v.record(v.string(), v.string())

/**
 * Schema for single operation request body
 */
export const CreateOperationBodySchema = v.object({
  type: OperationTypeSchema,
  params: OperationParamsSchema,
  description: v.pipe(v.string(), v.nonEmpty('Description is required'), v.maxLength(500)),
  command: v.pipe(v.string(), v.nonEmpty('Command is required'), v.maxLength(1000)),
})

/**
 * Schema for batch operation request body
 */
export const BatchOperationsBodySchema = v.array(CreateOperationBodySchema)

// ============================================================================
// Type-specific Operation Params Schemas
// ============================================================================

/** @internal */
export const OrgAddUserParamsSchema = v.object({
  org: OrgNameSchema,
  user: UsernameSchema,
  role: OrgRoleSchema,
})

const OrgRemoveUserParamsSchema = v.object({
  org: OrgNameSchema,
  user: UsernameSchema,
})

const TeamCreateParamsSchema = v.object({
  scopeTeam: ScopeTeamSchema,
})

const TeamDestroyParamsSchema = v.object({
  scopeTeam: ScopeTeamSchema,
})

const TeamAddUserParamsSchema = v.object({
  scopeTeam: ScopeTeamSchema,
  user: UsernameSchema,
})

const TeamRemoveUserParamsSchema = v.object({
  scopeTeam: ScopeTeamSchema,
  user: UsernameSchema,
})

/** @internal */
export const AccessGrantParamsSchema = v.object({
  permission: PermissionSchema,
  scopeTeam: ScopeTeamSchema,
  pkg: PackageNameSchema,
})

const AccessRevokeParamsSchema = v.object({
  scopeTeam: ScopeTeamSchema,
  pkg: PackageNameSchema,
})

const OwnerAddParamsSchema = v.object({
  user: UsernameSchema,
  pkg: PackageNameSchema,
})

const OwnerRemoveParamsSchema = v.object({
  user: UsernameSchema,
  pkg: PackageNameSchema,
})

/** @internal */
export const PackageInitParamsSchema = v.object({
  name: NewPackageNameSchema,
  author: v.optional(UsernameSchema),
})

// GitHub repository in owner/repo format, must not start with a dash
const GITHUB_REPOSITORY_RE = /^[\w.][\w.-]*\/[\w.][\w.-]*$/
// GitHub Actions workflow filename ending in .yml or .yaml, must not start with a dash
const GITHUB_FILE_RE = /^[\w.][\w.-]*\.ya?ml$/
// GitLab project path in group/project or group/subgroup/project format, must not start with a dash
const GITLAB_PROJECT_RE = /^[\w.][\w.-]*(?:\/[\w.][\w.-]*)+$/
// GitLab CI config path ending in .yml or .yaml, must not start with a dash
const GITLAB_FILE_RE = /^[\w.][\w./-]*\.ya?ml$/
// Deployment environment name, must not start with a dash
const ENVIRONMENT_RE = /^[\w.][\w.-]*$/
// GitLab environment name, allows /, spaces, $, {}, . and -, but not leading/trailing /
const GITLAB_ENVIRONMENT_RE = /^[\w.${}](?:[\w .${}/-]*[\w.${}-])?$/
// Standard 8-4-4-4-12 UUID
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// VCS origin in provider/owner/repo format, must not start with a dash
const VCS_ORIGIN_RE = /^[\w.][\w.-]*(?:\/[\w.][\w.-]*){2,}$/
// Trust configuration id: safe identifier starting with a word character
const TRUST_ID_RE = /^(?!_)\w[\w.:-]{0,127}$/

const TrustFlagSchema = v.picklist(['true', 'false'], 'Must be "true" or "false"')

const hasTrustPermission = (input: { allowPublish: string; allowStagePublish: string }) =>
  input.allowPublish === 'true' || input.allowStagePublish === 'true'

const TrustedPublisherIdSchema = v.pipe(
  v.string(),
  v.nonEmpty('Trusted publisher ID is required'),
  v.maxLength(128, 'Trusted publisher ID is too long'),
  v.regex(TRUST_ID_RE, 'Invalid trusted publisher ID format'),
)

const EnvironmentNameSchema = v.pipe(
  v.string(),
  v.maxLength(255, 'Environment name is too long'),
  v.regex(ENVIRONMENT_RE, 'Invalid environment name'),
)

const GitlabEnvironmentNameSchema = v.pipe(
  v.string(),
  v.maxLength(255, 'Environment name is too long'),
  v.regex(GITLAB_ENVIRONMENT_RE, 'Invalid environment name'),
)

const GithubRepositorySchema = v.pipe(
  v.string(),
  v.nonEmpty('Repository is required'),
  v.maxLength(200, 'Repository is too long'),
  v.regex(GITHUB_REPOSITORY_RE, 'Repository must be owner/repo'),
)

const GithubFileSchema = v.pipe(
  v.string(),
  v.nonEmpty('Workflow file is required'),
  v.maxLength(200, 'Workflow file is too long'),
  v.regex(GITHUB_FILE_RE, 'Workflow file must be a .yml or .yaml filename'),
)

const GitlabProjectSchema = v.pipe(
  v.string(),
  v.nonEmpty('Project is required'),
  v.maxLength(300, 'Project is too long'),
  v.regex(GITLAB_PROJECT_RE, 'Project must be group/project'),
)

const GitlabFileSchema = v.pipe(
  v.string(),
  v.nonEmpty('CI config file is required'),
  v.maxLength(300, 'CI config file is too long'),
  v.regex(GITLAB_FILE_RE, 'CI config file must be a safe path ending in .yml or .yaml'),
  v.check(input => {
    if (input.startsWith('/') || input.includes('//')) return false
    return input.split('/').every(segment => segment !== '' && segment !== '.' && segment !== '..')
  }, 'CI config file path must be relative with no empty or dot segments'),
)

const UuidSchema = v.pipe(
  v.string(),
  v.nonEmpty('ID is required'),
  v.regex(UUID_RE, 'Must be a valid UUID'),
)

export function parseContextIds(value: string): string[] {
  return value.split(/[\s,]+/).filter(Boolean)
}

const ContextIdsSchema = v.pipe(
  v.string(),
  v.nonEmpty('Context IDs are required'),
  v.check(input => {
    const ids = parseContextIds(input)
    return ids.length > 0 && ids.every(id => UUID_RE.test(id))
  }, 'Context IDs must be a comma-separated list of UUIDs'),
)

const VcsOriginSchema = v.pipe(
  v.string(),
  v.nonEmpty('VCS origin is required'),
  v.maxLength(200, 'VCS origin is too long'),
  v.regex(VCS_ORIGIN_RE, 'VCS origin must be provider/owner/repo'),
)

export const TrustGithubParamsSchema = v.pipe(
  v.object({
    pkg: PackageNameSchema,
    repository: GithubRepositorySchema,
    file: GithubFileSchema,
    environment: v.optional(EnvironmentNameSchema),
    allowPublish: TrustFlagSchema,
    allowStagePublish: TrustFlagSchema,
  }),
  v.check(input => hasTrustPermission(input), 'At least one permission must be enabled'),
)

export const TrustGitlabParamsSchema = v.pipe(
  v.object({
    pkg: PackageNameSchema,
    project: GitlabProjectSchema,
    file: GitlabFileSchema,
    environment: v.optional(GitlabEnvironmentNameSchema),
    allowPublish: TrustFlagSchema,
    allowStagePublish: TrustFlagSchema,
  }),
  v.check(input => hasTrustPermission(input), 'At least one permission must be enabled'),
)

export const TrustCircleciParamsSchema = v.pipe(
  v.object({
    pkg: PackageNameSchema,
    orgId: UuidSchema,
    projectId: UuidSchema,
    pipelineDefinitionId: UuidSchema,
    vcsOrigin: VcsOriginSchema,
    contextIds: v.optional(ContextIdsSchema),
    allowPublish: TrustFlagSchema,
    allowStagePublish: TrustFlagSchema,
  }),
  v.check(input => hasTrustPermission(input), 'At least one permission must be enabled'),
)

export const TrustRevokeParamsSchema = v.object({
  pkg: PackageNameSchema,
  id: TrustedPublisherIdSchema,
})

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Validates operation params based on operation type
 * @throws ValiError if validation fails
 */
export function validateOperationParams(
  type: v.InferOutput<typeof OperationTypeSchema>,
  params: Record<string, string>,
): void {
  switch (type) {
    case 'org:add-user':
      v.parse(OrgAddUserParamsSchema, params)
      break
    case 'org:rm-user':
      v.parse(OrgRemoveUserParamsSchema, params)
      break
    case 'org:set-role':
      v.parse(OrgAddUserParamsSchema, params) // same params as add-user
      break
    case 'team:create':
      v.parse(TeamCreateParamsSchema, params)
      break
    case 'team:destroy':
      v.parse(TeamDestroyParamsSchema, params)
      break
    case 'team:add-user':
      v.parse(TeamAddUserParamsSchema, params)
      break
    case 'team:rm-user':
      v.parse(TeamRemoveUserParamsSchema, params)
      break
    case 'access:grant':
      v.parse(AccessGrantParamsSchema, params)
      break
    case 'access:revoke':
      v.parse(AccessRevokeParamsSchema, params)
      break
    case 'owner:add':
      v.parse(OwnerAddParamsSchema, params)
      break
    case 'owner:rm':
      v.parse(OwnerRemoveParamsSchema, params)
      break
    case 'package:init':
      v.parse(PackageInitParamsSchema, params)
      break
    case 'trust:github':
      v.parse(TrustGithubParamsSchema, params)
      break
    case 'trust:gitlab':
      v.parse(TrustGitlabParamsSchema, params)
      break
    case 'trust:circleci':
      v.parse(TrustCircleciParamsSchema, params)
      break
    case 'trust:revoke':
      v.parse(TrustRevokeParamsSchema, params)
      break
  }
}

/**
 * Safe parse wrapper that returns a formatted error message
 */
export function safeParse<T extends v.GenericSchema>(
  schema: T,
  input: unknown,
): { success: true; data: v.InferOutput<T> } | { success: false; error: string } {
  const result = v.safeParse(schema, input)
  if (result.success) {
    return { success: true, data: result.output }
  }
  // Format the first error message
  const firstIssue = result.issues[0]
  const path = firstIssue?.path?.map(p => p.key).join('.') || ''
  const message = firstIssue?.message || 'Validation failed'
  return {
    success: false,
    error: path ? `${path}: ${message}` : message,
  }
}
