import { describe, expect, it } from 'vite-plus/test'
import { dependencyNameRoute, docsRoute, packageRoute } from '~/utils/router'

describe('dependencyNameRoute', () => {
  it('links a registry range to its package page', () => {
    expect(dependencyNameRoute('react', '^1.0.0')).toEqual(packageRoute('react'))
  })

  it('links an npm alias to the real package page', () => {
    expect(dependencyNameRoute('my-alias', 'npm:string-width@^4.2.0')).toEqual(
      packageRoute('string-width'),
    )
  })

  it.each([
    [
      'github:cwnicoletti/react-native-progress',
      'https://github.com/cwnicoletti/react-native-progress',
    ],
    ['git+https://github.com/npm/cli.git', 'https://github.com/npm/cli'],
    ['git+ssh://git@github.com/npm/cli.git', 'https://github.com/npm/cli'],
    ['gitlab:user/repo', 'https://gitlab.com/user/repo'],
  ])('links the git dependency %s to its repo', (spec, repoUrl) => {
    expect(dependencyNameRoute('pkg', spec)).toBe(repoUrl)
  })

  it('links a tarball dependency to its URL', () => {
    expect(dependencyNameRoute('pkg', 'https://example.com/pkg.tgz')).toBe(
      'https://example.com/pkg.tgz',
    )
  })

  it.each(['file:../local', 'link:../local', 'workspace:*'])('has no link for %s', spec => {
    expect(dependencyNameRoute('pkg', spec)).toBeNull()
  })
})

describe('docsRoute', () => {
  it('emits a scoped name as two path segments (literal slash, not %2F)', () => {
    // A single "@org/name" segment would be URL-encoded to "@org%2Fname"; the
    // docs route must keep the scope slash literal by splitting it into two.
    expect(docsRoute('@vitest/pretty-format', '4.1.10')).toEqual({
      name: 'docs',
      params: { path: ['@vitest', 'pretty-format', 'v', '4.1.10'] },
    })
  })

  it('handles an unscoped name with a version', () => {
    expect(docsRoute('nuxt', '4.2.0')).toEqual({
      name: 'docs',
      params: { path: ['nuxt', 'v', '4.2.0'] },
    })
  })

  it('omits the version marker when no version is given', () => {
    expect(docsRoute('@vitest/pretty-format')).toEqual({
      name: 'docs',
      params: { path: ['@vitest', 'pretty-format'] },
    })
  })

  it('strips whitespace from the version', () => {
    expect(docsRoute('nuxt', ' 4.2.0 ')).toEqual({
      name: 'docs',
      params: { path: ['nuxt', 'v', '4.2.0'] },
    })
  })

  it('keeps a package literally named "v" separate from the version marker', () => {
    expect(docsRoute('v', '1.0.0')).toEqual({
      name: 'docs',
      params: { path: ['v', 'v', '1.0.0'] },
    })
  })

  it('handles a scoped package whose name is "v"', () => {
    expect(docsRoute('@org/v', '1.0.0')).toEqual({
      name: 'docs',
      params: { path: ['@org', 'v', 'v', '1.0.0'] },
    })
  })
})
