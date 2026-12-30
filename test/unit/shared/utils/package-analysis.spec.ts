import { describe, expect, it } from 'vite-plus/test'
import {
  analyzePackage,
  detectModuleFormat,
  detectTypesStatus,
  getCreatePackageName,
  getCreateShortName,
  getPackageNameFromTypes,
  getTypesPackageName,
  hasBuiltInTypes,
} from '#shared/utils/package-analysis'

describe('detectModuleFormat', () => {
  it('detects ESM from type: module', () => {
    expect(detectModuleFormat({ type: 'module', main: 'index.js' })).toBe('esm')
  })

  it('detects CJS from type: commonjs', () => {
    expect(detectModuleFormat({ type: 'commonjs', main: 'index.js' })).toBe('cjs')
  })

  it('detects CJS when no type field (default)', () => {
    expect(detectModuleFormat({ main: 'index.js' })).toBe('cjs')
  })

  it('detects dual from module + main fields', () => {
    expect(detectModuleFormat({ module: 'index.mjs', main: 'index.js' })).toBe('dual')
  })

  it('detects dual from type + module + main fields', () => {
    expect(detectModuleFormat({ type: 'module', module: 'index.js', main: 'index.cjs' })).toBe(
      'dual',
    )
  })

  it('detects esm from type + module + main fields', () => {
    expect(detectModuleFormat({ type: 'module', module: 'index.js', main: 'index.js' })).toBe('esm')
  })

  it('detects ESM from module field without main', () => {
    expect(detectModuleFormat({ module: 'index.mjs' })).toBe('esm')
  })

  it('detects dual from exports with import + require conditions', () => {
    expect(
      detectModuleFormat({
        exports: {
          '.': {
            import: './index.mjs',
            require: './index.cjs',
          },
        },
      }),
    ).toBe('dual')
  })

  it('detects ESM from exports with only import condition', () => {
    expect(
      detectModuleFormat({
        type: 'module',
        exports: {
          '.': {
            import: './index.js',
          },
        },
      }),
    ).toBe('esm')
  })

  it('detects CJS from exports with only require condition', () => {
    expect(
      detectModuleFormat({
        exports: {
          '.': {
            require: './index.cjs',
          },
        },
      }),
    ).toBe('cjs')
  })

  it('detects dual from nested exports with both conditions', () => {
    expect(
      detectModuleFormat({
        exports: {
          '.': {
            import: {
              types: './dist/index.d.mts',
              default: './dist/index.mjs',
            },
            require: {
              types: './dist/index.d.ts',
              default: './dist/index.cjs',
            },
          },
        },
      }),
    ).toBe('dual')
  })

  it('returns cjs for empty package (npm default)', () => {
    // npm treats packages without type field as CommonJS
    expect(detectModuleFormat({})).toBe('cjs')
  })

  it('detect dual from JSON exports', () => {
    expect(
      detectModuleFormat({
        main: 'test.json',
        exports: {
          '.': './test.json',
        },
      }),
    ).toBe('dual')
  })

  it('detect esm from JSON exports', () => {
    expect(
      detectModuleFormat({
        exports: {
          '.': './test.json',
        },
      }),
    ).toBe('esm')
  })

  it('detects ESM when a type: module package uses default conditions', () => {
    expect(
      detectModuleFormat({
        type: 'module',
        exports: {
          '.': {
            types: './dist/index.d.ts',
            default: './dist/index.js',
          },
        },
      }),
    ).toBe('esm')
  })

  it('preserves type: module through export fallback arrays', () => {
    // The .js sits behind a fallback array, so this only resolves to ESM if the
    // package type survives the recursion into the array
    expect(
      detectModuleFormat({
        type: 'module',
        exports: {
          '.': ['./dist/index.js'],
          './init': './dist/init.cjs',
        },
      }),
    ).toBe('dual')
  })

  it('detects dual when a type: module package also exports a .cjs subpath', () => {
    // A .js entry in a type: module package is ESM, so a CJS subpath elsewhere
    // makes the package dual rather than reclassifying the whole thing as CJS
    expect(
      detectModuleFormat({
        type: 'module',
        exports: {
          '.': {
            types: './dist/index.d.ts',
            default: './dist/index.js',
          },
          './init': {
            types: './dist/init.d.cts',
            default: './dist/init.cjs',
          },
        },
      }),
    ).toBe('dual')
  })

  it('detects CJS when a commonjs package uses default conditions', () => {
    expect(
      detectModuleFormat({
        type: 'commonjs',
        exports: {
          '.': {
            types: './dist/index.d.ts',
            default: './dist/index.js',
          },
        },
      }),
    ).toBe('cjs')
  })

  it('ignores a re-exported package.json when inferring format', () => {
    // "./package.json": "./package.json" is boilerplate, not an ESM entry point
    expect(
      detectModuleFormat({
        type: 'commonjs',
        exports: {
          '.': {
            types: './dist/index.d.ts',
            default: './dist/index.js',
          },
          './package.json': './package.json',
        },
      }),
    ).toBe('cjs')
  })

  it('detects WASM from main field', () => {
    expect(detectModuleFormat({ main: 'main.wasm' })).toBe('wasm')
  })
})

describe('detectTypesStatus', () => {
  it('detects included types from types field', () => {
    expect(detectTypesStatus({ types: './index.d.ts' })).toEqual({ kind: 'included' })
  })

  it('detects included types from typings field', () => {
    expect(detectTypesStatus({ typings: './index.d.ts' })).toEqual({ kind: 'included' })
  })

  it('detects included types from exports with types condition', () => {
    expect(
      detectTypesStatus({
        exports: {
          '.': {
            types: './index.d.ts',
            default: './index.js',
          },
        },
      }),
    ).toEqual({ kind: 'included' })
  })

  it('detects @types package when provided', () => {
    expect(detectTypesStatus({}, { packageName: '@types/lodash' })).toEqual({
      kind: '@types',
      packageName: '@types/lodash',
    })
  })

  it('includes deprecation info in @types detection', () => {
    expect(
      detectTypesStatus({}, { packageName: '@types/lodash', deprecated: 'Now included in lodash' }),
    ).toEqual({
      kind: '@types',
      packageName: '@types/lodash',
      deprecated: 'Now included in lodash',
    })
  })

  it('returns none when no types detected', () => {
    expect(detectTypesStatus({})).toEqual({ kind: 'none' })
  })

  it('detects included types when matching declaration file exists for entry point', () => {
    expect(
      detectTypesStatus(
        { type: 'module', exports: { '.': './dist/index.mjs' } },
        undefined,
        new Set(['dist/index.mjs', 'dist/index.d.mts']),
      ),
    ).toEqual({ kind: 'included' })
  })

  it('does not detect types from unrelated .d.ts files in the package', () => {
    expect(
      detectTypesStatus(
        { type: 'module', exports: { '.': './dist/index.mjs' } },
        undefined,
        new Set(['dist/index.mjs', 'env.d.ts', 'shims-vue.d.ts']),
      ),
    ).toEqual({ kind: 'none' })
  })
})

describe('detectTypesStatus implicit types from entry points', () => {
  it('finds .d.mts matching .mjs export entry point', () => {
    expect(
      detectTypesStatus(
        { type: 'module', exports: { '.': './dist/index.mjs' } },
        undefined,
        new Set(['dist/index.d.mts']),
      ),
    ).toEqual({ kind: 'included' })
  })

  it('finds .d.cts matching .cjs export entry point', () => {
    expect(
      detectTypesStatus(
        { exports: { '.': { require: './dist/index.cjs' } } },
        undefined,
        new Set(['dist/index.d.cts']),
      ),
    ).toEqual({ kind: 'included' })
  })

  it('finds .d.ts matching .js export entry point', () => {
    expect(
      detectTypesStatus(
        { exports: { '.': './dist/index.js' } },
        undefined,
        new Set(['dist/index.d.ts']),
      ),
    ).toEqual({ kind: 'included' })
  })

  it('finds .d.mts matching .mjs main entry point', () => {
    expect(
      detectTypesStatus(
        { type: 'module', main: 'dist/index.mjs' },
        undefined,
        new Set(['dist/index.d.mts']),
      ),
    ).toEqual({ kind: 'included' })
  })

  it('finds .d.ts matching .js module entry point', () => {
    expect(
      detectTypesStatus({ module: './dist/index.js' }, undefined, new Set(['dist/index.d.ts'])),
    ).toEqual({ kind: 'included' })
  })

  it('returns none when no declaration file matches any entry point', () => {
    expect(
      detectTypesStatus(
        { type: 'module', exports: { '.': './dist/index.mjs' } },
        undefined,
        new Set(['dist/other.d.mts', 'types/env.d.ts']),
      ),
    ).toEqual({ kind: 'none' })
  })
})

describe('analyzePackage with files (implicit types)', () => {
  it('detects included types when matching declaration file exists for entry point', () => {
    const pkg = { type: 'module' as const, exports: { '.': './dist/index.mjs' } }
    const files = new Set(['dist/index.mjs', 'dist/index.d.mts'])
    const result = analyzePackage(pkg, { files })
    expect(result.types).toEqual({ kind: 'included' })
  })

  it('returns none when no declaration file matches entry point', () => {
    const pkg = { type: 'module' as const, exports: { '.': './dist/index.mjs' } }
    const files = new Set(['dist/index.mjs'])
    const result = analyzePackage(pkg, { files })
    expect(result.types).toEqual({ kind: 'none' })
  })

  it('returns none when only unrelated .d.ts files exist', () => {
    const pkg = { type: 'module' as const, exports: { '.': './dist/index.mjs' } }
    const files = new Set(['dist/index.mjs', 'env.d.ts'])
    const result = analyzePackage(pkg, { files })
    expect(result.types).toEqual({ kind: 'none' })
  })
})

describe('getTypesPackageName', () => {
  it('handles unscoped package', () => {
    expect(getTypesPackageName('lodash')).toBe('@types/lodash')
  })

  it('handles scoped package', () => {
    expect(getTypesPackageName('@nuxt/kit')).toBe('@types/nuxt__kit')
  })
})

describe('getPackageNameFromTypes', () => {
  it.each([
    ['@types/foo', 'foo'],
    ['@types/scope__pkg', '@scope/pkg'],
    ['@types/scope__pkg__name', '@scope/pkg__name'],
    ['@types/my-scope__pkg.name', '@my-scope/pkg.name'],
  ])('maps %s to %s', (types, original) => {
    expect(getPackageNameFromTypes(types)).toBe(original)
  })

  it.each([
    'foo',
    '@scope/pkg',
    '@types/',
    '@types/__pkg',
    '@types/scope__',
    '@types/bad name',
    '@types/scope__..',
    '@types/scope%2Fpkg',
    '@types/foo/v/1.0.0',
    '@types/@scope/pkg',
    '@types/types__foo',
  ])('does not map %s', name => {
    expect(getPackageNameFromTypes(name)).toBeUndefined()
  })
})

describe('hasBuiltInTypes', () => {
  it('returns true when types field is present', () => {
    expect(hasBuiltInTypes({ types: './index.d.ts' })).toBe(true)
  })

  it('returns true when typings field is present', () => {
    expect(hasBuiltInTypes({ typings: './index.d.ts' })).toBe(true)
  })

  it('returns true when exports has types condition', () => {
    expect(
      hasBuiltInTypes({
        exports: {
          '.': {
            types: './index.d.ts',
            default: './index.js',
          },
        },
      }),
    ).toBe(true)
  })

  it('returns false when no types are present', () => {
    expect(hasBuiltInTypes({ main: 'index.js' })).toBe(false)
  })

  it('returns false for empty package', () => {
    expect(hasBuiltInTypes({})).toBe(false)
  })
})

describe('analyzePackage', () => {
  it('analyzes Vue package correctly', () => {
    const result = analyzePackage({
      name: 'vue',
      type: undefined,
      main: 'index.js',
      module: 'dist/vue.runtime.esm-bundler.js',
      types: 'dist/vue.d.ts',
      exports: {
        '.': {
          import: './dist/vue.runtime.esm-bundler.js',
          require: './index.js',
        },
      },
    })

    expect(result.moduleFormat).toBe('dual')
    expect(result.types).toEqual({ kind: 'included' })
  })

  it('analyzes ESM-only package correctly', () => {
    const result = analyzePackage({
      name: 'execa',
      type: 'module',
      exports: {
        types: './index.d.ts',
        default: './index.js',
      },
    })

    expect(result.moduleFormat).toBe('esm')
    expect(result.types).toEqual({ kind: 'included' })
  })

  it('includes engines when present', () => {
    const result = analyzePackage({
      name: 'test',
      main: 'index.js',
      engines: {
        bun: '>=1.0.0',
        node: '>=18',
        npm: '>=9',
      },
    })

    expect(result.engines).toEqual({
      bun: '>=1.0.0',
      node: '>=18',
      npm: '>=9',
    })
  })

  it('detects @types package when typesPackage info is provided', () => {
    const result = analyzePackage(
      { name: 'express', main: 'index.js' },
      { typesPackage: { packageName: '@types/express' } },
    )

    expect(result.types).toEqual({ kind: '@types', packageName: '@types/express' })
  })

  it('includes deprecation info for @types package', () => {
    const result = analyzePackage(
      { name: 'express', main: 'index.js' },
      { typesPackage: { packageName: '@types/express', deprecated: 'Use included types instead' } },
    )

    expect(result.types).toEqual({
      kind: '@types',
      packageName: '@types/express',
      deprecated: 'Use included types instead',
    })
  })

  it('includes createPackage when provided', () => {
    const result = analyzePackage(
      { name: 'vite', main: 'index.js' },
      { createPackage: { packageName: 'create-vite' } },
    )

    expect(result.createPackage).toEqual({ packageName: 'create-vite' })
  })

  it('includes deprecation info for createPackage', () => {
    const result = analyzePackage(
      { name: 'foo', main: 'index.js' },
      { createPackage: { packageName: 'create-foo', deprecated: 'Use different tool' } },
    )

    expect(result.createPackage).toEqual({
      packageName: 'create-foo',
      deprecated: 'Use different tool',
    })
  })
})

describe('getCreatePackageName', () => {
  it('handles unscoped package', () => {
    expect(getCreatePackageName('vite')).toBe('create-vite')
  })

  it('handles scoped package', () => {
    expect(getCreatePackageName('@nuxt/app')).toBe('@nuxt/create-app')
  })

  it('handles single-word package', () => {
    expect(getCreatePackageName('next')).toBe('create-next')
  })

  it('handles hyphenated package', () => {
    expect(getCreatePackageName('solid-js')).toBe('create-solid-js')
  })
})

describe('getCreateShortName', () => {
  it('extracts name from unscoped create-* package', () => {
    expect(getCreateShortName('create-vite')).toBe('vite')
  })

  it('extracts name from scoped create-* package preserving scope', () => {
    expect(getCreateShortName('@vue/create-app')).toBe('@vue/app')
  })

  it('returns full name if not a create-* package', () => {
    expect(getCreateShortName('vite')).toBe('vite')
  })

  it('returns full name for scoped package without create- prefix', () => {
    expect(getCreateShortName('@scope/foo')).toBe('@scope/foo')
  })

  it('extracts name from create-next-app style packages', () => {
    expect(getCreateShortName('create-next-app')).toBe('next-app')
  })

  it('returns scope only for @scope/create packages', () => {
    expect(getCreateShortName('@angular/create')).toBe('@angular')
  })
})
