import { createRequire } from 'node:module'
import { defineVitestProject } from '@nuxt/test-utils/config'
import { defineConfig } from 'vite-plus'
import { playwright } from 'vite-plus/test/browser-playwright'

const rootDir = import.meta.dirname

/**
 * The generated `#build/fetch` module binds `$fetch` to a module-scoped copy of `globalThis.$fetch`
 * at import time. Component tests replace the global with `vi.stubGlobal('$fetch', ...)` after the
 * Nuxt app has been imported, so the binding has to resolve the global on every call.
 */
function liveDollarFetch() {
  const CLIENT_BINDING_RE =
    /export const \$fetch = (?:import\.meta\.test \? globalThis\.\$fetch \|\| _\$fetch\.create\(\{\}(?:, \{ fetch \})?\) : \/\*#__PURE__\*\/ _\$fetch\.create\(\{\}(?:, \{ fetch \})?\)|\/\*#__PURE__\*\/ \(\(\) => globalThis\.\$fetch \|\|= _\$fetch\.create\(\{ baseURL: baseURL\(\) \}\)\)\(\))/
  const SERVER_BINDING_RE = /export const \$fetch = globalThis\.\$fetch/
  const RESOLVE_GLOBAL = `new Proxy(function () {}, {
  apply: (_target, _thisArg, args) => globalThis.$fetch(...args),
  get: (_target, property) => Reflect.get(globalThis.$fetch, property),
  has: (_target, property) => Reflect.has(globalThis.$fetch, property),
})`
  return {
    name: 'npmx:test:live-dollar-fetch',
    transform(code: string, id: string) {
      if (!id.startsWith('virtual:nuxt:')) return
      if (CLIENT_BINDING_RE.test(code)) {
        return code.replace(
          CLIENT_BINDING_RE,
          `export const $fetch = /*#__PURE__*/ (() => {
  globalThis.$fetch ||= _$fetch.create({})
  return ${RESOLVE_GLOBAL}
})()`,
        )
      }
      if (SERVER_BINDING_RE.test(code)) {
        return code.replace(SERVER_BINDING_RE, `export const $fetch = ${RESOLVE_GLOBAL}`)
      }
    },
  }
}

export default defineConfig({
  run: {
    tasks: {
      'lint': {
        command: 'vp lint && vp fmt --check',
      },
      'knip': {
        command: 'knip && knip --production --exclude dependencies',
      },
      'check:vite-plus': {
        command: 'node scripts/check-vite-plus-pins.ts',
      },
      'generate:lexicons': {
        command:
          'lex build --lexicons lexicons --out shared/types/lexicons --import-ext .ts --clear',
      },
      'generate:sprite': {
        command: 'node scripts/generate-file-tree-sprite.ts',
      },
      'i18n:check': {
        command: 'node scripts/compare-translations.ts',
        // Off because the script rewrites locale files (never cacheable), and
        // caching triggers a vp spawn failure on the CI arm runner.
        // See https://github.com/voidzero-dev/vite-task/issues/506
        cache: false,
      },
      'i18n:report': {
        command: 'node scripts/find-invalid-translations.ts',
      },
      'i18n:schema': {
        command: 'node scripts/generate-i18n-schema.ts',
      },
      'lint:css': {
        command: 'node scripts/unocss-checker.ts',
      },
      'zizmor': {
        command: 'zizmor --pedantic .',
      },
      'zizmor:fix': {
        command: 'zizmor --pedantic --fix .',
      },
      'build:lunaria': {
        command: 'node ./lunaria/lunaria.ts',
      },
    },
  },
  lint: {
    plugins: ['unicorn', 'typescript', 'oxc', 'vue', 'vitest'],
    jsPlugins: ['@e18e/eslint-plugin', 'eslint-plugin-regexp', './scripts/oxlint-i18n-plural.mjs'],
    categories: {
      correctness: 'error',
      suspicious: 'warn',
      perf: 'warn',
    },
    rules: {
      'vitest/require-mock-type-parameters': 'off',
      'no-console': 'warn',
      'no-await-in-loop': 'off',
      'unicorn/no-array-sort': 'off',
      'no-restricted-globals': 'error',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'vitest',
              message: 'Import Vitest APIs from vite-plus/test instead.',
            },
          ],
          patterns: [
            {
              group: ['vitest/*'],
              message: 'Import Vitest APIs from the matching vite-plus/test entry instead.',
            },
          ],
        },
      ],
      'typescript/consistent-type-imports': 'error',
      'i18n-plural/require-numeric-plural-choice': 'error',
      'e18e/prefer-array-from-map': 'error',
      'e18e/prefer-timer-args': 'error',
      'e18e/prefer-date-now': 'error',
      'e18e/prefer-regex-test': 'error',
      'e18e/prefer-array-some': 'error',
      // RegExp - Possible Errors
      'regexp/no-contradiction-with-assertion': 'error',
      'regexp/no-dupe-disjunctions': 'error',
      'regexp/no-empty-alternative': 'error',
      'regexp/no-empty-capturing-group': 'error',
      'regexp/no-empty-character-class': 'error',
      'regexp/no-empty-group': 'error',
      'regexp/no-empty-lookarounds-assertion': 'error',
      'regexp/no-escape-backspace': 'error',
      'regexp/no-invalid-regexp': 'error',
      'regexp/no-lazy-ends': 'error',
      'regexp/no-misleading-capturing-group': 'error',
      'regexp/no-misleading-unicode-character': 'error',
      'regexp/no-missing-g-flag': 'error',
      'regexp/no-optional-assertion': 'error',
      'regexp/no-potentially-useless-backreference': 'error',
      'regexp/no-super-linear-backtracking': 'error',
      'regexp/no-useless-assertions': 'error',
      'regexp/no-useless-backreference': 'error',
      'regexp/no-useless-dollar-replacements': 'error',
      'regexp/strict': 'error',
      // RegExp - Best Practices
      'regexp/confusing-quantifier': 'warn',
      'regexp/control-character-escape': 'error',
      'regexp/negation': 'error',
      'regexp/no-dupe-characters-character-class': 'error',
      'regexp/no-empty-string-literal': 'error',
      'regexp/no-extra-lookaround-assertions': 'error',
      'regexp/no-invisible-character': 'error',
      'regexp/no-legacy-features': 'error',
      'regexp/no-non-standard-flag': 'error',
      'regexp/no-obscure-range': 'error',
      'regexp/no-octal': 'error',
      'regexp/no-standalone-backslash': 'error',
      'regexp/no-trivially-nested-assertion': 'error',
      'regexp/no-trivially-nested-quantifier': 'error',
      'regexp/no-unused-capturing-group': 'warn',
      'regexp/no-useless-character-class': 'error',
      'regexp/no-useless-flag': 'error',
      'regexp/no-useless-lazy': 'error',
      'regexp/no-useless-quantifier': 'error',
      'regexp/no-useless-range': 'error',
      'regexp/no-useless-set-operand': 'error',
      'regexp/no-useless-string-literal': 'error',
      'regexp/no-useless-two-nums-quantifier': 'error',
      'regexp/no-zero-quantifier': 'error',
      'regexp/optimal-lookaround-quantifier': 'warn',
      'regexp/optimal-quantifier-concatenation': 'error',
      'regexp/prefer-predefined-assertion': 'error',
      'regexp/prefer-range': 'error',
      'regexp/prefer-set-operation': 'error',
      'regexp/simplify-set-operations': 'error',
      'regexp/use-ignore-case': 'error',
      // RegExp - Stylistic
      'regexp/match-any': 'warn',
      'regexp/no-useless-escape': 'warn',
      'regexp/no-useless-non-capturing-group': 'warn',
      'regexp/prefer-character-class': 'warn',
      'regexp/prefer-d': 'warn',
      'regexp/prefer-plus-quantifier': 'warn',
      'regexp/prefer-question-quantifier': 'warn',
      'regexp/prefer-star-quantifier': 'warn',
      'regexp/prefer-unicode-codepoint-escapes': 'warn',
      'regexp/prefer-w': 'warn',
      'regexp/sort-flags': 'warn',
    },
    overrides: [
      {
        files: [
          'server/**/*',
          'cli/**/*',
          'scripts/**/*',
          'modules/**/*',
          'app/components/OgImage/*',
        ],
        rules: {
          'no-console': 'off',
        },
      },
    ],
    ignorePatterns: [
      '.output/**',
      '.data/**',
      '.nuxt/**',
      '.nitro/**',
      '.cache/**',
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  fmt: {
    semi: false,
    singleQuote: true,
    arrowParens: 'avoid',
    quoteProps: 'consistent',
    sortImports: {
      newlinesBetween: false,
      groups: [
        'type-builtin',
        'type-external',
        'type-internal',
        ['type-parent', 'type-sibling', 'type-index'],
        'value-builtin',
        'value-external',
        'value-internal',
        ['value-parent', 'value-sibling', 'value-index'],
        'unknown',
      ],
    },
  },
  staged: {
    'i18n/locales/*':
      'node ./lunaria/lunaria.ts && node scripts/generate-i18n-schema.ts && vp fmt i18n/schema.json && git add i18n/schema.json',
    '*.{js,ts,mjs,cjs,vue}': 'vp lint --fix',
    '*.vue': 'node scripts/unocss-checker.ts',
    '*.{js,ts,mjs,cjs,vue,json,yml,md,html,css}': 'vp fmt',
  },
  test: {
    projects: [
      {
        resolve: {
          alias: {
            '~': `${rootDir}/app`,
            '~~': rootDir,
            '#shared': `${rootDir}/shared`,
            '#server': `${rootDir}/server`,
          },
        },
        test: {
          name: 'unit',
          include: ['test/unit/**/*.{test,spec}.ts'],
          environment: 'node',
          // Nuxt loads local modules and server files natively while resolving this config,
          // so unit tests must go through Vite to keep their module mocks effective.
          server: { deps: { inline: true } },
        },
      },
      () =>
        defineVitestProject({
          plugins: [liveDollarFetch()],
          resolve: {
            alias: {
              // Work around Vitest mixing browser and CommonJS Vue compiler builds.
              // https://github.com/vitest-dev/vitest/issues/11177
              // Remove this alias and the createRequire import once an upstream fix lets
              // the Nuxt browser suite, including accessibility tests, pass without them.
              '@vue/compiler-dom': createRequire(import.meta.resolve('@vue/test-utils')).resolve(
                '@vue/compiler-dom/dist/compiler-dom.esm-browser.js',
              ),
            },
          },
          test: {
            name: 'nuxt',
            include: ['test/nuxt/**/*.{test,spec}.ts'],
            environment: 'nuxt',
            environmentOptions: {
              nuxt: {
                rootDir,
                overrides: {
                  vue: {
                    runtimeCompiler: true,
                  },
                  experimental: {
                    payloadExtraction: false,
                  },
                  pwa: {
                    pwaAssets: { disabled: true },
                  },
                  ogImage: { enabled: false },
                },
              },
            },
            browser: {
              enabled: true,
              provider: playwright(),
              instances: [{ browser: 'chromium', headless: true }],
            },
          },
        }),
    ],
    coverage: {
      enabled: true,
      provider: 'v8',
      include: ['{app,cli,server,shared}/**/*.{ts,vue}'],
    },
  },
})
