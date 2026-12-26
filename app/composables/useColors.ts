import {
  useMutationObserver,
  useResizeObserver,
  useSupported,
  usePreferredDark,
} from '@vueuse/core'
import {
  computed,
  shallowRef,
  type ComputedRef,
  type Ref,
  type ShallowRef,
  unref,
  watch,
} from 'vue'

type CssVariableSource = HTMLElement | null | undefined | Ref<HTMLElement | null | undefined>

// Add existing css variables to expose in component scripts
const colorVariables = [
  '--accent',
  '--bg',
  '--bg-elevated',
  '--bg-subtle',
  '--border',
  '--border-hover',
  '--border-subtle',
  '--fg',
  '--fg-muted',
  '--fg-subtle',
  '--fg-error',
] as const

function readCssVariable(element: HTMLElement, variableName: string): string {
  return getComputedStyle(element).getPropertyValue(variableName).trim()
}

function toCamelCase(cssVariable: string): string {
  return cssVariable.replace(/^--/, '').replace(/-([a-z0-9])/gi, (_, c) => c.toUpperCase())
}

function resolveElement(element: CssVariableSource): HTMLElement | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null
  const resolved = unref(element)
  return resolved ?? document.documentElement
}

export function useColors(
  element: ShallowRef<HTMLElement | null, HTMLElement | null>,
  options: { watchHtmlAttributes?: boolean; watchResize?: boolean } = {},
): { colors: ComputedRef<Record<string, string>> } {
  const recomputeToken = shallowRef(0)
  const isPreferredDark = usePreferredDark()

  const invalidateColors = () => {
    recomputeToken.value += 1
  }

  const isClientSupported = useSupported(
    () => typeof window !== 'undefined' && typeof document !== 'undefined',
  )

  watch(isPreferredDark, invalidateColors)

  const colors = computed<Record<string, string>>(() => {
    void recomputeToken.value
    const resolvedElement = resolveElement(element)
    if (!resolvedElement) return {}
    const result: Record<string, string> = {}
    for (const variable of colorVariables) {
      result[toCamelCase(variable)] = readCssVariable(resolvedElement, variable)
    }
    return result
  })

  if (options.watchResize) {
    useResizeObserver(element, invalidateColors)
  }

  if (options.watchHtmlAttributes && isClientSupported.value) {
    useMutationObserver(document.documentElement, invalidateColors, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-theme', 'data-bg-theme'],
    })
  }

  return { colors }
}

/**
 * Resolve a map of CSS colors (variables, `color-mix()`, any color syntax) against an element,
 * for consumers like canvas that cannot resolve them themselves.
 * Returns `null` until the element is available.
 */
export function useResolvedColors<T extends Record<string, string>>(
  element: ShallowRef<HTMLElement | null, HTMLElement | null>,
  sources: T,
  options: { watchHtmlAttributes?: boolean } = {},
): { colors: ComputedRef<Record<keyof T, string> | null> } {
  const recomputeToken = shallowRef(0)
  const isPreferredDark = usePreferredDark()
  const invalidateColors = () => {
    recomputeToken.value += 1
  }

  watch(isPreferredDark, invalidateColors)

  if (options.watchHtmlAttributes && typeof document !== 'undefined') {
    useMutationObserver(document.documentElement, invalidateColors, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-theme', 'data-bg-theme'],
    })
  }

  const colors = computed(() => {
    void recomputeToken.value
    const resolvedElement = unref(element)
    if (!resolvedElement || typeof window === 'undefined') return null

    // Let the browser compute each color on the element itself, then restore its own color
    const ownColor = resolvedElement.style.color
    const result = {} as Record<keyof T, string>
    for (const key of Object.keys(sources) as (keyof T)[]) {
      resolvedElement.style.color = sources[key]!
      result[key] = getComputedStyle(resolvedElement).color
    }
    resolvedElement.style.color = ownColor
    return result
  })

  return { colors }
}
