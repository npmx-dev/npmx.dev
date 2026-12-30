import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vite-plus/test'
import {
  createRequireNumericPluralChoiceRule,
  loadPluralKeys,
} from '../../../scripts/oxlint-i18n-plural.mjs'

function runRule(callNode: Record<string, unknown>, pluralKeys: Set<string>) {
  const reports: Array<{ node: unknown; messageId: string; data?: Record<string, string> }> = []
  const rule = createRequireNumericPluralChoiceRule(pluralKeys)
  const visitor = rule.create({
    report(entry: { node: unknown; messageId: string; data?: Record<string, string> }) {
      reports.push(entry)
    },
  })
  visitor.CallExpression(callNode)
  return reports
}

const pluralKeys = loadPluralKeys()

function callT(calleeName: string, args: unknown[]) {
  return {
    type: 'CallExpression',
    callee: { type: 'Identifier', name: calleeName },
    arguments: args,
  }
}

const keyLit = (value: string) => ({ type: 'Literal', value })
const numLit = (value: number) => ({ type: 'Literal', value })
const ident = (name: string) => ({ type: 'Identifier', name })
const formatCall = (argName: string) => ({
  type: 'CallExpression',
  callee: {
    type: 'MemberExpression',
    object: ident('numberFormatter'),
    property: ident('format'),
  },
  arguments: [ident(argName)],
})
const paramsObj = (name: string, value: unknown) => ({
  type: 'ObjectExpression',
  properties: [{ type: 'Property', computed: false, key: ident(name), value }],
})

describe('i18n-plural/require-numeric-plural-choice', () => {
  it('detects plural keys that only have plural forms in non-English locales', () => {
    expect(pluralKeys.has('package.trends.downloads_heatmap.copy_alt.excluded_days')).toBe(true)
  })

  it('reports formatted-string count without a numeric plural choice', () => {
    const reports = runRule(
      callT('$t', [
        keyLit('package.trends.downloads_heatmap.copy_alt.excluded_days'),
        paramsObj('count', formatCall('excludedDays')),
      ]),
      pluralKeys,
    )
    expect(reports).toHaveLength(1)
    expect(reports[0].messageId).toBe('nonNumericChoice')
  })

  it('accepts formatted count when a numeric plural choice is passed as the 3rd arg', () => {
    const reports = runRule(
      callT('$t', [
        keyLit('package.trends.downloads_heatmap.copy_alt.excluded_days'),
        paramsObj('count', formatCall('excludedDays')),
        ident('excludedDays'),
      ]),
      pluralKeys,
    )
    expect(reports).toHaveLength(0)
  })

  it('accepts account_menu.ops with numeric operationCount (regression case)', () => {
    const reports = runRule(
      callT('$t', [keyLit('account_menu.ops'), paramsObj('count', ident('operationCount'))]),
      pluralKeys,
    )
    expect(reports).toHaveLength(0)
  })

  it('accepts numeric count or n for Russian plural counts (1, 2, 5)', () => {
    const key = 'package.trends.downloads_heatmap.copy_alt.excluded_days'
    for (const count of [1, 2, 5]) {
      expect(
        runRule(callT('t', [keyLit(key), paramsObj('count', numLit(count))]), pluralKeys),
      ).toEqual([])
      expect(runRule(callT('t', [keyLit(key), paramsObj('n', numLit(count))]), pluralKeys)).toEqual(
        [],
      )
    }
  })

  it('skips dynamic keys and unknown variables without false positives', () => {
    expect(
      runRule(callT('t', [ident('dynamicKey'), paramsObj('count', formatCall('x'))]), pluralKeys),
    ).toEqual([])
    expect(
      runRule(
        callT('t', [
          keyLit('package.trends.downloads_heatmap.copy_alt.excluded_days'),
          paramsObj('count', ident('maybeNumeric')),
        ]),
        pluralKeys,
      ),
    ).toEqual([])
  })

  it('reports formatted-string 3rd arg and positional 2nd arg', () => {
    const key = 'package.trends.downloads_heatmap.copy_alt.excluded_days'
    expect(
      runRule(
        callT('$t', [keyLit(key), paramsObj('count', formatCall('n')), formatCall('n')]),
        pluralKeys,
      ),
    ).toHaveLength(1)
    expect(runRule(callT('$t', [keyLit(key), formatCall('n')]), pluralKeys)).toHaveLength(1)
  })

  it('handles MemberExpression callees, TS wrappers, and 3rd-arg options objects', () => {
    const key = 'package.trends.downloads_heatmap.copy_alt.excluded_days'
    const memberCall = {
      type: 'CallExpression',
      callee: { type: 'MemberExpression', object: ident('i18n'), property: ident('t') },
      arguments: [
        keyLit(key),
        {
          type: 'TSAsExpression',
          expression: paramsObj('count', {
            type: 'ParenthesizedExpression',
            expression: formatCall('excludedDays'),
          }),
        },
        paramsObj('locale', keyLit('ru')),
      ],
    }
    expect(runRule(memberCall, pluralKeys)).toHaveLength(1)

    const withNumericPluralOption = {
      ...memberCall,
      arguments: [
        keyLit(key),
        paramsObj('count', formatCall('excludedDays')),
        paramsObj('plural', numLit(2)),
      ],
    }
    expect(runRule(withNumericPluralOption, pluralKeys)).toHaveLength(0)

    const templateCount = callT('t', [
      keyLit(key),
      paramsObj('count', { type: 'TemplateLiteral', expressions: [], quasis: [] }),
    ])
    expect(runRule(templateCount, pluralKeys)).toHaveLength(1)
  })

  it('selects distinct Russian plural forms for 1, 2, and 5 excluded days', () => {
    const ru = JSON.parse(
      readFileSync(join(import.meta.dirname, '../../../i18n/locales/ru-RU.json'), 'utf8'),
    )
    const forms = ru.package.trends.downloads_heatmap.copy_alt.excluded_days
      .split('|')
      .map((s: string) => s.trim())
    expect(forms).toHaveLength(3)
    expect(forms[0]).toContain('день')
    expect(forms[1]).toContain('дня')
    expect(forms[2]).toContain('дней')
  })

  it('ignores computed member expressions like obj[t](...) and obj[format](n)', () => {
    const key = 'package.trends.downloads_heatmap.copy_alt.excluded_days'
    const computedCallee = {
      type: 'CallExpression',
      callee: {
        type: 'MemberExpression',
        computed: true,
        object: ident('obj'),
        property: ident('t'),
      },
      arguments: [keyLit(key), paramsObj('count', formatCall('n'))],
    }
    expect(runRule(computedCallee, pluralKeys)).toEqual([])

    const computedFormat = callT('$t', [
      keyLit(key),
      paramsObj('count', {
        type: 'CallExpression',
        callee: {
          type: 'MemberExpression',
          computed: true,
          object: ident('numberFormatter'),
          property: ident('format'),
        },
        arguments: [ident('n')],
      }),
    ])
    expect(runRule(computedFormat, pluralKeys)).toEqual([])
  })

  it('applies the rule to Vue templates via vp lint', () => {
    const repoRoot = join(import.meta.dirname, '../../..')
    const vpEntry = join(repoRoot, 'node_modules', 'vite-plus', 'bin', 'vp')
    const dir = mkdtempSync(join(tmpdir(), 'npmx-i18n-plural '))
    const badVue = join(dir, 'Bad Template.vue')
    const goodVue = join(dir, 'Good Template.vue')

    try {
      writeFileSync(
        badVue,
        `<script lang="ts">
export const meta = { name: 'Bad' }
</script>
<script setup lang="ts">
const excludedDays = 2
const numberFormatter = new Intl.NumberFormat('ru')
const foo = () => {}
</script>
<template>
  <p>{{ $t?.('package.trends.downloads_heatmap.copy_alt.excluded_days', { count: numberFormatter.format(excludedDays) }) }}</p>
  <button @click="foo(); $t ('package.trends.downloads_heatmap.copy_alt.excluded_days', { count: numberFormatter.format(excludedDays) })">x</button>
  <span :[$t('package.trends.downloads_heatmap.copy_alt.excluded_days',{count:numberFormatter.format(excludedDays)})]="'ok'" />
</template>
`,
      )
      writeFileSync(
        goodVue,
        `<script setup lang="ts">
const excludedDays = 2
const operationCount = 5
const numberFormatter = new Intl.NumberFormat('ru')
</script>
<template>
  <p>{{ $t('account_menu.ops', { count: operationCount }) }}</p>
  <p>{{ $t('package.trends.downloads_heatmap.copy_alt.excluded_days', { count: numberFormatter.format(excludedDays) }, excludedDays) }}</p>
</template>
`,
      )

      let failed = false
      let output = ''
      try {
        execFileSync(process.execPath, [vpEntry, 'lint', badVue], {
          cwd: repoRoot,
          encoding: 'utf8',
        })
      } catch (error: any) {
        failed = true
        output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`
      }
      expect(failed).toBe(true)
      expect(output).toContain('require-numeric-plural-choice')
      expect(output).toContain('template line 10')
      expect(output).toContain('template line 11')
      expect(output).toContain('template line 12')
      // Dual-script SFC must report each violation exactly once.
      expect(output.match(/require-numeric-plural-choice/g)).toHaveLength(3)

      const goodOut = execFileSync(process.execPath, [vpEntry, 'lint', goodVue], {
        cwd: repoRoot,
        encoding: 'utf8',
      })
      expect(goodOut).not.toContain('require-numeric-plural-choice')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }, 20_000)
})
