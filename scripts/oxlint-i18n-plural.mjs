import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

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

/**
 * Statically detects expressions guaranteed to produce a string rather than a
 * number. Unknown variables and arbitrary function calls return false so we do
 * not report false positives when static analysis cannot prove the type.
 */
function isKnownStringExpression(rawNode) {
  const node = unwrapExpression(rawNode)
  if (!node) return false
  if (node.type === 'Literal') return typeof node.value === 'string'
  if (node.type === 'TemplateLiteral') return true
  if (node.type === 'CallExpression') {
    const callee = unwrapExpression(node.callee)
    if (callee.type === 'Identifier' && callee.name === 'String') return true
    if (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
      return callee.property.name === 'format' || callee.property.name === 'toLocaleString'
    }
  }
  return false
}

function isTranslationCall(node) {
  if (node.type !== 'CallExpression') return false
  const callee = unwrapExpression(node.callee)
  if (callee.type === 'Identifier') return callee.name === '$t' || callee.name === 't'
  if (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
    return callee.property.name === '$t' || callee.property.name === 't'
  }
  return false
}

function getPropertyKeyName(prop) {
  if (prop.type !== 'Property' || prop.computed) return null
  if (prop.key.type === 'Identifier') return prop.key.name
  if (prop.key.type === 'Literal' && typeof prop.key.value === 'string') return prop.key.value
  return null
}

function findProperty(objNode, name) {
  return objNode.properties.find(prop => getPropertyKeyName(prop) === name)
}

/**
 * Limitations: dynamic translation keys (non-literal first argument) and
 * values whose type cannot be determined statically (e.g. arbitrary variables
 * or helper return values) are intentionally skipped to avoid false positives.
 * Matches any `t()` / `$t()` / `*.t()` / `*.$t()` call, but filtering by
 * known plural keys keeps collision risk negligible.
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
      return {
        CallExpression(node) {
          if (!isTranslationCall(node)) return
          const [rawKeyArg, rawSecondArg, rawThirdArg] = node.arguments
          const keyArg = unwrapExpression(rawKeyArg)
          if (!keyArg || keyArg.type !== 'Literal' || typeof keyArg.value !== 'string') return
          if (!keys.has(keyArg.value)) return

          const secondArg = unwrapExpression(rawSecondArg)
          const thirdArg = unwrapExpression(rawThirdArg)

          // Explicit 3rd argument: either a plural choice or an options object.
          if (thirdArg) {
            if (thirdArg.type === 'ObjectExpression') {
              const pluralProp = findProperty(thirdArg, 'plural')
              if (pluralProp) {
                if (isKnownStringExpression(pluralProp.value)) {
                  context.report({
                    node: pluralProp.value,
                    messageId: 'nonNumericChoice',
                    data: { key: keyArg.value },
                  })
                }
                return
              }
              // No explicit `plural` option — fall through to inspect `secondArg`.
            } else {
              if (isKnownStringExpression(thirdArg)) {
                context.report({
                  node: thirdArg,
                  messageId: 'nonNumericChoice',
                  data: { key: keyArg.value },
                })
              }
              return
            }
          }

          if (!secondArg) return

          // Named params object: flag formatted-string `count` / `n`.
          if (secondArg.type === 'ObjectExpression') {
            for (const prop of secondArg.properties) {
              const name = getPropertyKeyName(prop)
              if ((name === 'count' || name === 'n') && isKnownStringExpression(prop.value)) {
                context.report({
                  node: prop.value,
                  messageId: 'nonNumericChoice',
                  data: { key: keyArg.value },
                })
              }
            }
            return
          }

          // Positional 2nd argument used directly as plural choice.
          if (isKnownStringExpression(secondArg)) {
            context.report({
              node: secondArg,
              messageId: 'nonNumericChoice',
              data: { key: keyArg.value },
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
