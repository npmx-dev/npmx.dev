import type { RepoRef } from '#shared/utils/git-providers'

/**
 * The same-origin API path for a repository endpoint. The owner is encoded as one
 * segment because GitLab subgroups contain a slash.
 */
export function repoApiPath(ref: RepoRef, endpoint: string): string {
  const path = `/api/repo/${ref.provider}/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}/${endpoint}`
  return ref.host ? `${path}?host=${encodeURIComponent(ref.host)}` : path
}
