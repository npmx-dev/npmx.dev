import { describe, expect, it } from 'vite-plus/test'
import {
  attachDirectoryChildren,
  findTreeNode,
  getInitialExpandDir,
  hydrateFileTree,
  mergeFileTrees,
  resolveMissingDirectoryFetch,
} from '~/utils/file-tree'
import type { PackageFileTree, PackageFileTreeWireNode } from '#shared/types/npm-registry'

describe('hydrateFileTree', () => {
  it('reconstructs paths from tree position and preserves unloaded directory state', () => {
    const wire: PackageFileTreeWireNode[] = [
      {
        name: 'lib',
        type: 'directory',
        size: 120,
        children: [
          { name: 'aws', type: 'directory', size: 100 },
          { name: 'index.ts', type: 'file', size: 20 },
        ],
      },
      { name: 'package.json', type: 'file', size: 50 },
    ]

    expect(hydrateFileTree(wire)).toEqual([
      {
        name: 'lib',
        path: 'lib',
        type: 'directory',
        size: 120,
        children: [
          { name: 'aws', path: 'lib/aws', type: 'directory', size: 100, children: undefined },
          { name: 'index.ts', path: 'lib/index.ts', type: 'file', size: 20 },
        ],
      },
      { name: 'package.json', path: 'package.json', type: 'file', size: 50 },
    ])
  })

  it('prefixes paths when hydrating a subdirectory slice', () => {
    const wire: PackageFileTreeWireNode[] = [
      { name: 'ec2.d.ts', type: 'file', size: 10 },
      { name: 'sub', type: 'directory', size: 5 },
    ]

    expect(hydrateFileTree(wire, 'lib/aws')).toEqual([
      { name: 'ec2.d.ts', path: 'lib/aws/ec2.d.ts', type: 'file', size: 10 },
      { name: 'sub', path: 'lib/aws/sub', type: 'directory', size: 5, children: undefined },
    ])
  })
})

describe('mergeFileTrees', () => {
  it('preserves loaded branches from both existing and incoming trees', () => {
    const existing: PackageFileTree[] = [
      {
        name: 'lib',
        path: 'lib',
        type: 'directory',
        size: 100,
        children: [
          {
            name: 'aws',
            path: 'lib/aws',
            type: 'directory',
            size: 60,
            children: [{ name: 's3.d.ts', path: 'lib/aws/s3.d.ts', type: 'file', size: 60 }],
          },
          { name: 'stripe', path: 'lib/stripe', type: 'directory', size: 40 },
        ],
      },
    ]

    const incoming: PackageFileTree[] = [
      {
        name: 'lib',
        path: 'lib',
        type: 'directory',
        size: 100,
        children: [
          { name: 'aws', path: 'lib/aws', type: 'directory', size: 60 },
          {
            name: 'stripe',
            path: 'lib/stripe',
            type: 'directory',
            size: 40,
            children: [
              { name: 'index.d.ts', path: 'lib/stripe/index.d.ts', type: 'file', size: 40 },
            ],
          },
        ],
      },
    ]

    const merged = mergeFileTrees(existing, incoming)
    expect(merged[0]?.children?.[0]?.children).toHaveLength(1)
    expect(merged[0]?.children?.[1]?.children).toHaveLength(1)
  })
})

describe('attachDirectoryChildren', () => {
  it('attaches children to a nested directory without mutating siblings', () => {
    const tree: PackageFileTree[] = [
      {
        name: 'lib',
        path: 'lib',
        type: 'directory',
        size: 100,
        children: [{ name: 'aws', path: 'lib/aws', type: 'directory', size: 100 }],
      },
      { name: 'package.json', path: 'package.json', type: 'file', size: 50 },
    ]

    const updated = attachDirectoryChildren(tree, 'lib/aws', [
      { name: 's3.d.ts', path: 'lib/aws/s3.d.ts', type: 'file', size: 100 },
    ])

    expect(updated[0]?.children?.[0]?.children).toEqual([
      { name: 's3.d.ts', path: 'lib/aws/s3.d.ts', type: 'file', size: 100 },
    ])
    expect(updated[1]).toBe(tree[1])
  })
})

describe('findTreeNode', () => {
  const tree: PackageFileTree[] = [
    {
      name: 'src',
      path: 'src',
      type: 'directory',
      children: [{ name: 'index.ts', path: 'src/index.ts', type: 'file', size: 10 }],
    },
  ]

  it('finds files and directories while respecting trailing slashes', () => {
    expect(findTreeNode(tree, 'src')?.type).toBe('directory')
    expect(findTreeNode(tree, 'src/')?.type).toBe('directory')
    expect(findTreeNode(tree, 'src/index.ts')?.type).toBe('file')
    expect(findTreeNode(tree, 'src/index.ts/')).toBeNull()
    expect(findTreeNode(tree, 'missing')).toBeNull()
  })
})

describe('getInitialExpandDir', () => {
  it('returns null for root and top-level entries without trailing slash', () => {
    expect(getInitialExpandDir(null)).toBeNull()
    expect(getInitialExpandDir('')).toBeNull()
    expect(getInitialExpandDir('package.json')).toBeNull()
    expect(getInitialExpandDir('lib')).toBeNull()
  })

  it('returns parent directory for nested paths and full directory for trailing-slash paths', () => {
    expect(getInitialExpandDir('src/index.ts')).toBe('src')
    expect(getInitialExpandDir('lib/AWS/Macie2/Alarm.d.ts')).toBe('lib/AWS/Macie2')
    expect(getInitialExpandDir('lib/')).toBe('lib')
    expect(getInitialExpandDir('lib/AWS/Macie2/')).toBe('lib/AWS/Macie2')
  })
})

describe('resolveMissingDirectoryFetch', () => {
  const tree: PackageFileTree[] = [
    {
      name: 'dist',
      path: 'dist',
      type: 'directory',
      children: [
        { name: 'client', path: 'dist/client', type: 'directory' },
        {
          name: 'server',
          path: 'dist/server',
          type: 'directory',
          children: [{ name: 'index.js', path: 'dist/server/index.js', type: 'file', size: 10 }],
        },
      ],
    },
    { name: 'package.json', path: 'package.json', type: 'file', size: 50 },
  ]

  it('returns null when the path is already loaded or missing from a loaded directory', () => {
    expect(resolveMissingDirectoryFetch(tree, 'package.json')).toBeNull()
    expect(resolveMissingDirectoryFetch(tree, 'dist/server/index.js')).toBeNull()
    expect(resolveMissingDirectoryFetch(tree, 'dist/server/missing.js')).toBeNull()
    expect(resolveMissingDirectoryFetch(tree, 'missing/path')).toBeNull()
  })

  it('uses single-directory fetch when only one directory level is unloaded', () => {
    expect(resolveMissingDirectoryFetch(tree, 'dist/client')).toEqual({
      mode: 'dir',
      dirPath: 'dist/client',
    })
    expect(resolveMissingDirectoryFetch(tree, 'dist/client/')).toEqual({
      mode: 'dir',
      dirPath: 'dist/client',
    })
    expect(resolveMissingDirectoryFetch(tree, 'dist/client/app.js')).toEqual({
      mode: 'dir',
      dirPath: 'dist/client',
    })
  })

  it('uses expand fetch when jumping multiple unloaded levels deep', () => {
    expect(resolveMissingDirectoryFetch(tree, 'dist/client/sub/deep/app.js')).toEqual({
      mode: 'expand',
      dirPath: 'dist/client/sub/deep',
    })
    expect(resolveMissingDirectoryFetch(tree, 'dist/client/sub/deep/')).toEqual({
      mode: 'expand',
      dirPath: 'dist/client/sub/deep',
    })
  })
})
