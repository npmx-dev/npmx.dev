import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { babelParse, parse } from 'vue/compiler-sfc'

const LOCALES_DIR = join(import.meta.dirname, '../i18n/locales')
const pluralKeyCache = new Map()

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
    expressions.push(node.content.content)
  }
  if (Array.isArray(node.props)) {
    for (const prop of node.props) {
      // NodeTypes.DIRECTIVE === 7
      if (prop?.type === 7 && prop.exp?.type === 4 && !prop.exp.isStatic) {
        expressions.push(prop.exp.content)
      }
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) walkVueTemplateExpressions(child, expressions)
  }
}

function findVueTemplateIssues(sfcSource, keys) {
  const { descriptor } = parse(sfcSource)
  if (!descriptor.template?.ast) return []
  const expressions = []
  walkVueTemplateExpressions(descriptor.template.ast, expressions)

  const issues = []
  for (const expr of expressions) {
    if (!expr.includes('t(')) continue
    let ast
    try {
      ast = babelParse(`(${expr})`, { plugins: ['typescript'] })
    } catch {
      continue
    }
    walkBabelAst(ast, astNode => {
      const issue = collectInvalidPluralKey(astNode, keys)
      if (issue) issues.push(issue.key)
    })
  }
  return issues
}

/**
 * Limitations: dynamic translation keys (non-literal first argument) and
 * values whose type cannot be determined statically (e.g. arbitrary variables
 * or helper return values) are intentionally skipped to avoid false positives.
 * Matches any `t()` / `$t()` / `*.t()` / `*.$t()` call, but filtering by
 * known plural keys keeps collision risk negligible.
 *
 * Oxlint JS plugins only traverse `<script>` in `.vue` files, so `Program`
 * also parses `<template>` via `vue/compiler-sfc` when linting `.vue` files.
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
      },
    },
    create(context) {
      const keys = pluralKeys ?? loadPluralKeys()
      const checkedVueFiles = new Set()

      return {
        Program(programNode) {
          const filename = context.filename ?? context.physicalFilename
          if (!filename || !filename.endsWith('.vue') || checkedVueFiles.has(filename)) return
          if (!existsSync(filename)) return
          checkedVueFiles.add(filename)

          let sfcSource
          try {
            sfcSource = readFileSync(filename, 'utf8')
          } catch {
            return
          }
          for (const key of findVueTemplateIssues(sfcSource, keys)) {
            context.report({
              node: programNode,
              messageId: 'nonNumericChoice',
              data: { key },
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
