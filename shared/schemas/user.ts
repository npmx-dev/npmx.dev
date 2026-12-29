import * as v from 'valibot'

const NPM_USERNAME_RE = /^[a-z0-9]([\w.-]*[a-z0-9])?$/i
const NPM_USERNAME_MAX_LENGTH = 50

const GITHUB_LOGIN_RE = /^[a-z0-9][a-z0-9-]{0,38}$/i

/**
 * Schema for npm usernames.
 */
const NpmUsernameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty('Username is required'),
  v.maxLength(NPM_USERNAME_MAX_LENGTH, 'Username is too long'),
  v.regex(NPM_USERNAME_RE, 'Invalid username format'),
)

/**
 * Schema for Gravatar query inputs.
 */
export const GravatarQuerySchema = v.object({
  username: NpmUsernameSchema,
})

/**
 * Schema for the username of a contributor to npmx.
 */
export const ContributorParamsSchema = v.object({
  username: v.pipe(v.string(), v.regex(GITHUB_LOGIN_RE, 'Invalid GitHub username')),
})
