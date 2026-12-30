import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { babelParse, parse } from 'vue/compiler-sfc'

const LOCALES_DIR = join(import.meta.dirname, '../i18n/locales')
const pluralKeyCache = new Map()
const CALL_PREFILTER_RE = /(?:^|[^\w$])\$?t\s*(?:\?\.\s*)?\(/
const V_FOR_SEP_RE = /\s+(?:in|of)\s+/

/**
 * Collect every dotted translation key whose value contains `|` in any locale.
 * Cached by directory path so checking all files stays fast.
 */
export function loadPluralKeys(localesDir = LOCALES_DIR) {
  const cached = pluralKeyCache.get(localesDir)
  if (cached) return cached

  const keys = new Set()
  for (const file of readdirSync(localesDir)) {
    if (!file.endsWith('.json')) continue
    const fullPath = join(localesDir, file)
    let data
    try {
      data = JSON.parse(readFileSync(fullPath, 'utf8'))
    } catch (error) {
      throw new Error(`Failed to parse locale file ${file}: ${error.message}`, { cause: error })
    }
    collectPluralKeys(data, '', keys)
  }
  pluralKeyCache.set(localesDir, keys)
  return keys
}

function collectPluralKeys(obj, prefix, out) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return
  for (const [key, value] of Object.entries(obj)) {
    if (key === '$schema') continue
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      if (value.includes('|')) out.add(fullKey)
    } else {
      collectPluralKeys(value, fullKey, out)
    }
  }
}

function unwrapExpression(node) {
  let current = node
  while (
    current &&
    (current.type === 'TSAsExpression' ||
      current.type === 'TSSatisfiesExpression' ||
      current.type === 'TSNonNullExpression' ||
      current.type === 'ParenthesizedExpression' ||
      current.type === 'ChainExpression')
  ) {
    current = current.expression
  }
  return current
}

function getStringLiteralValue(rawNode) {
  const node = unwrapExpression(rawNode)
  if (!node) return null
  if (
    (node.type === 'Literal' || node.type === 'StringLiteral') &&
    typeof node.value === 'string'
  ) {
    return node.value
  }
  return null
}

/**
 * Statically detects expressions guaranteed to produce a string rather than a
 * number. Unknown variables and arbitrary function calls return false so we do
 * not report false positives when static analysis cannot prove the type.
 */
function isKnownStringExpression(rawNode) {
  const node = unwrapExpression(rawNode)
  if (!node) return false
  if (node.type === 'Literal' || node.type === 'StringLiteral') {
    return typeof node.value === 'string'
  }
  if (node.type === 'TemplateLiteral') return true
  if (node.type === 'CallExpression' || node.type === 'OptionalCallExpression') {
    const callee = unwrapExpression(node.callee)
    if (callee.type === 'Identifier' && callee.name === 'String') return true
    if (
      (callee.type === 'MemberExpression' || callee.type === 'OptionalMemberExpression') &&
      !callee.computed &&
      callee.property.type === 'Identifier'
    ) {
      return callee.property.name === 'format' || callee.property.name === 'toLocaleString'
    }
  }
  return false
}

function isTranslationCall(node) {
  if (node.type !== 'CallExpression' && node.type !== 'OptionalCallExpression') return false
  const callee = unwrapExpression(node.callee)
  if (callee.type === 'Identifier') return callee.name === '$t' || callee.name === 't'
  if (
    (callee.type === 'MemberExpression' || callee.type === 'OptionalMemberExpression') &&
    !callee.computed &&
    callee.property.type === 'Identifier'
  ) {
    return callee.property.name === '$t' || callee.property.name === 't'
  }
  return false
}

function getPropertyKeyName(prop) {
  if ((prop.type !== 'Property' && prop.type !== 'ObjectProperty') || prop.computed) return null
  if (prop.key.type === 'Identifier') return prop.key.name
  if (
    (prop.key.type === 'Literal' || prop.key.type === 'StringLiteral') &&
    typeof prop.key.value === 'string'
  ) {
    return prop.key.value
  }
  return null
}

function findProperty(objNode, name) {
  return objNode.properties.find(prop => getPropertyKeyName(prop) === name)
}

function collectInvalidPluralKey(node, keys) {
  if (!isTranslationCall(node)) return null
  const [rawKeyArg, rawSecondArg, rawThirdArg] = node.arguments
  const key = getStringLiteralValue(rawKeyArg)
  if (key === null || !keys.has(key)) return null

  const secondArg = unwrapExpression(rawSecondArg)
  const thirdArg = unwrapExpression(rawThirdArg)

  // Explicit 3rd argument: either a plural choice or an options object.
  if (thirdArg) {
    if (thirdArg.type === 'ObjectExpression') {
      const pluralProp = findProperty(thirdArg, 'plural')
      if (pluralProp) {
        return isKnownStringExpression(pluralProp.value) ? { target: pluralProp.value, key } : null
      }
      // No explicit `plural` option — fall through to inspect `secondArg`.
    } else {
      return isKnownStringExpression(thirdArg) ? { target: thirdArg, key } : null
    }
  }

  if (!secondArg) return null

  // Named params object: flag formatted-string `count` / `n`.
  if (secondArg.type === 'ObjectExpression') {
    for (const prop of secondArg.properties) {
      const name = getPropertyKeyName(prop)
      if ((name === 'count' || name === 'n') && isKnownStringExpression(prop.value)) {
        return { target: prop.value, key }
      }
    }
    return null
  }

  // Positional 2nd argument used directly as plural choice.
  return isKnownStringExpression(secondArg) ? { target: secondArg, key } : null
}

function walkBabelAst(node, visit) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) walkBabelAst(item, visit)
    return
  }
  if (typeof node.type === 'string') {
    visit(node)
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') continue
    if (value && typeof value === 'object') walkBabelAst(value, visit)
  }
}

function walkVueTemplateExpressions(node, expressions) {
  if (!node || typeof node !== 'object') return
  // NodeTypes.INTERPOLATION === 5, NodeTypes.SIMPLE_EXPRESSION === 4
  if (node.type === 5 && node.content?.type === 4 && !node.content.isStatic) {
    expressions.push({
      content: node.content.content,
      loc: node.content.loc?.start,
      kind: 'expr',
    })
  }
  if (Array.isArray(node.props)) {
    for (const prop of node.props) {
      // NodeTypes.DIRECTIVE === 7
      if (prop?.type !== 7) continue
      if (prop.arg?.type === 4 && !prop.arg.isStatic) {
        expressions.push({ content: prop.arg.content, loc: prop.arg.loc?.start, kind: 'expr' })
      }
      if (prop.exp?.type === 4 && !prop.exp.isStatic) {
        const kind =
          prop.name === 'for'
            ? 'for'
            : prop.name === 'slot'
              ? 'slot'
              : prop.name === 'on'
                ? 'on'
                : 'expr'
        expressions.push({ content: prop.exp.content, loc: prop.exp.loc?.start, kind })
      }
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) walkVueTemplateExpressions(child, expressions)
  }
}

function parseTemplateExpression(entry) {
  const { content, kind } = entry
  if (kind === 'for') {
    const match = V_FOR_SEP_RE.exec(content)
    const offset = match ? match.index + match[0].length : 0
    const rhs = match ? content.slice(offset) : content
    return {
      ast: babelParse(`(${rhs})`, { plugins: ['typescript'] }),
      offset,
      wrapCol: 1,
    }
  }
  if (kind === 'slot') {
    return {
      ast: babelParse(`((${content}) => {})`, { plugins: ['typescript'] }),
      offset: 0,
      wrapCol: 2,
    }
  }
  if (kind === 'on') {
    try {
      return { ast: babelParse(`(${content})`, { plugins: ['typescript'] }), offset: 0, wrapCol: 1 }
    } catch {
      return { ast: babelParse(content, { plugins: ['typescript'] }), offset: 0, wrapCol: 0 }
    }
  }
  return { ast: babelParse(`(${content})`, { plugins: ['typescript'] }), offset: 0, wrapCol: 1 }
}

function resolveTemplateLocation(entry, targetLoc, offset, wrapCol) {
  const baseLine = entry.loc?.line ?? 1
  const baseCol = entry.loc?.column ?? 1
  if (!targetLoc) return { line: baseLine, column: baseCol }

  // Account for any stripped `v-for` prefix newlines/columns.
  const prefix = entry.content.slice(0, offset)
  const prefixLines = prefix.split('\n')
  const extraLines = prefixLines.length - 1
  const extraCols = extraLines === 0 ? prefix.length : prefixLines[prefixLines.length - 1].length

  const line = baseLine + extraLines + (targetLoc.line - 1)
  const column =
    targetLoc.line === 1
      ? baseCol + extraCols + Math.max(0, targetLoc.column - wrapCol)
      : targetLoc.column + 1
  return { line, column }
}

function findVueTemplateIssues(sfcSource, keys, sourceCodeText) {
  const { descriptor } = parse(sfcSource)
  if (!descriptor.template?.ast) return []
  // Oxlint invokes create() once per script block; skip the second pass so
  // dual-script SFCs (<script> + <script setup>) only report each issue once.
  if (
    descriptor.script &&
    descriptor.scriptSetup &&
    sourceCodeText?.trim() === descriptor.scriptSetup.content.trim()
  ) {
    return []
  }

  const expressions = []
  walkVueTemplateExpressions(descriptor.template.ast, expressions)

  const issues = []
  for (const entry of expressions) {
    if (!CALL_PREFILTER_RE.test(entry.content)) continue
    let parsed
    try {
      parsed = parseTemplateExpression(entry)
    } catch {
      continue
    }
    walkBabelAst(parsed.ast, astNode => {
      const issue = collectInvalidPluralKey(astNode, keys)
      if (!issue) return
      const loc = resolveTemplateLocation(
        entry,
        issue.target.loc?.start,
        parsed.offset,
        parsed.wrapCol,
      )
      issues.push({ key: issue.key, line: String(loc.line), column: String(loc.column) })
    })
  }
  return issues
}

/**
 * Limitations:
 * - Dynamic translation keys (non-literal first argument) and values whose type
 *   cannot be determined statically are skipped to avoid false positives.
 * - Matches any `t()` / `$t()` / `*.t()` / `*.$t()` call, but filtering by
 *   known plural keys keeps collision risk negligible.
 * - Oxlint JS plugins only receive extracted `<script>` content for `.vue`
 *   files, so `<template>` is read from disk (or from an in-memory SFC buffer
 *   when present in tests) and checked once per SFC.
 * - Script-less `.vue` components are never visited by Oxlint JS plugins and
 *   therefore cannot be checked here without a separate CLI script.
 */
export function createRequireNumericPluralChoiceRule(pluralKeys) {
  return {
    meta: {
      type: 'problem',
      docs: {
        description:
          'Require a numeric plural choice when calling Vue I18n with a key that has plural forms in any locale.',
      },
      schema: [],
      messages: {
        nonNumericChoice:
          'Plural translation key "{{key}}" needs a numeric plural choice. Pass a number as the third argument (or keep `count`/`n` numeric).',
        nonNumericChoiceInTemplate:
          'Plural translation key "{{key}}" (template line {{line}}, column {{column}}) needs a numeric plural choice. Pass a number as the third argument (or keep `count`/`n` numeric).',
      },
    },
    create(context) {
      const keys = pluralKeys ?? loadPluralKeys()

      return {
        Program(programNode) {
          const filename = context.filename ?? context.physicalFilename
          if (!filename || !filename.endsWith('.vue')) return

          const sourceCodeText = context.sourceCode?.text
          let sfcSource
          if (sourceCodeText?.includes('<template')) {
            sfcSource = sourceCodeText
          } else if (existsSync(filename)) {
            try {
              sfcSource = readFileSync(filename, 'utf8')
            } catch {
              return
            }
          } else {
            return
          }

          const start = programNode.loc?.start ?? { line: 1, column: 0 }
          const anchorLoc = { start, end: start }
          for (const issue of findVueTemplateIssues(sfcSource, keys, sourceCodeText)) {
            context.report({
              loc: anchorLoc,
              messageId: 'nonNumericChoiceInTemplate',
              data: issue,
            })
          }
        },
        CallExpression(node) {
          const issue = collectInvalidPluralKey(node, keys)
          if (issue) {
            context.report({
              node: issue.target,
              messageId: 'nonNumericChoice',
              data: { key: issue.key },
            })
          }
        },
      }
    },
  }
}

export default {
  meta: {
    name: 'i18n-plural',
  },
  rules: {
    'require-numeric-plural-choice': createRequireNumericPluralChoiceRule(),
  },
}
