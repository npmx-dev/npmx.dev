import type { ThemeRegistration } from 'shiki'
import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'

let highlighter: HighlighterCore | null = null
let highlighterPromise: Promise<HighlighterCore> | null = null

function replaceThemeColors(
  theme: ThemeRegistration,
  replacements: Record<string, string>,
): ThemeRegistration {
  let themeString = JSON.stringify(theme)
  for (const [oldColor, newColor] of Object.entries(replacements)) {
    themeString = themeString.replaceAll(oldColor, newColor)
    themeString = themeString.replaceAll(oldColor.toLowerCase(), newColor)
    themeString = themeString.replaceAll(oldColor.toUpperCase(), newColor)
  }
  return JSON.parse(themeString)
}

export async function getShikiHighlighter(): Promise<HighlighterCore> {
  if (highlighter) {
    return highlighter
  }

  highlighterPromise ??= createHighlighterCore({
    themes: [
      import('@shikijs/themes/github-dark'),
      import('@shikijs/themes/github-light').then(t =>
        replaceThemeColors(t.default ?? t, {
          '#22863A': '#227436', // green
          '#E36209': '#BA4D02', // orange
          '#D73A49': '#CD3443', // red
          '#B31D28': '#AC222F', // red
        }),
      ),
    ],
    langs: [
      // Core web languages
      import('@shikijs/langs/javascript'),
      import('@shikijs/langs/typescript'),
      import('@shikijs/langs/json'),
      import('@shikijs/langs/jsonc'),
      import('@shikijs/langs/html'),
      import('@shikijs/langs/css'),
      import('@shikijs/langs/scss'),
      import('@shikijs/langs/less'),

      // Frameworks
      import('@shikijs/langs/vue'),
      import('@shikijs/langs/jsx'),
      import('@shikijs/langs/tsx'),
      import('@shikijs/langs/svelte'),
      import('@shikijs/langs/astro'),
      import('@shikijs/langs/glimmer-js'),
      import('@shikijs/langs/glimmer-ts'),

      // Shell/CLI
      import('@shikijs/langs/bash'),
      import('@shikijs/langs/shell'),

      // Config/Data formats
      import('@shikijs/langs/yaml'),
      import('@shikijs/langs/toml'),
      import('@shikijs/langs/xml'),
      import('@shikijs/langs/markdown'),

      // Other languages
      import('@shikijs/langs/diff'),
      import('@shikijs/langs/sql'),
      import('@shikijs/langs/graphql'),
      import('@shikijs/langs/python'),
      import('@shikijs/langs/rust'),
      import('@shikijs/langs/go'),
    ],
    langAlias: {
      gjs: 'glimmer-js',
      gts: 'glimmer-ts',
    },
    engine: createJavaScriptRegexEngine(),
  })
    .then(createdHighlighter => {
      highlighter = createdHighlighter
      return createdHighlighter
    })
    .catch(error => {
      highlighterPromise = null
      throw error
    })

  return highlighterPromise
}

/**
 * Grammars that rarely show up in npm packages. Each one is fetched the first
 * time a file in that language is highlighted, not when the highlighter is created.
 */
// Java is not listed here: @shikijs/langs/xml embeds it, and XML is loaded up front.
const lazyLanguages = {
  'c': () => import('@shikijs/langs/c'),
  'cmake': () => import('@shikijs/langs/cmake'),
  'cpp': () => import('@shikijs/langs/cpp'),
  'groovy': () => import('@shikijs/langs/groovy'),
  'kotlin': () => import('@shikijs/langs/kotlin'),
  'objective-c': () => import('@shikijs/langs/objective-c'),
  'objective-cpp': () => import('@shikijs/langs/objective-cpp'),
  'properties': () => import('@shikijs/langs/properties'),
  'swift': () => import('@shikijs/langs/swift'),
}

const lazyLanguageLoads = new Map<string, Promise<void>>()

function hasLoadedLanguage(shiki: HighlighterCore, language: string): boolean {
  return shiki.getLoadedLanguages().includes(language as never)
}

/**
 * Load a long-tail grammar if this highlighter does not already have it.
 * Common languages are registered in getShikiHighlighter() and resolve immediately.
 */
export async function ensureLanguageLoaded(
  shiki: HighlighterCore,
  language: string,
): Promise<void> {
  if (hasLoadedLanguage(shiki, language)) return

  // Own properties only: names like "__proto__" and "constructor" are not grammars.
  if (!Object.hasOwn(lazyLanguages, language)) return

  const load = lazyLanguages[language as keyof typeof lazyLanguages]

  let pending = lazyLanguageLoads.get(language)
  if (!pending) {
    pending = shiki
      .loadLanguage(load())
      .then(() => undefined)
      .catch((error: unknown) => {
        lazyLanguageLoads.delete(language)
        throw error
      })
    lazyLanguageLoads.set(language, pending)
  }

  await pending
}

/**
 * Synchronously highlight a code block using an already-initialized highlighter.
 * Use this when you have already awaited getShikiHighlighter() and need to
 * highlight multiple blocks without async overhead (e.g., in marked renderers).
 *
 * @param shiki - The initialized Shiki highlighter instance
 * @param code - The code to highlight
 * @param language - The language identifier (e.g., 'typescript', 'bash')
 * @returns HTML string with syntax highlighting
 */
export function highlightCodeSync(shiki: HighlighterCore, code: string, language: string): string {
  const loadedLangs = shiki.getLoadedLanguages()

  if (loadedLangs.includes(language as never)) {
    try {
      let html = shiki.codeToHtml(code, {
        lang: language,
        themes: { light: 'github-light', dark: 'github-dark' },
        defaultColor: 'dark',
      })
      // Remove inline style from <pre> tag so CSS can control appearance
      html = html.replace(/<pre([^>]*) style="[^"]*"/, '<pre$1')
      // Shiki doesn't encode > in text content (e.g., arrow functions =>)
      // We need to encode them for HTML validation
      return escapeRawGt(html)
    } catch {
      // Fall back to plain
    }
  }

  // Plain code block for unknown languages
  const escaped = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return `<pre><code class="language-${language}">${escaped}</code></pre>\n`
}

/**
 * Highlight a code block with syntax highlighting (async convenience wrapper).
 * Initializes the highlighter if needed, then delegates to highlightCodeSync.
 *
 * @param code - The code to highlight
 * @param language - The language identifier (e.g., 'typescript', 'bash')
 * @returns HTML string with syntax highlighting
 */
export async function highlightCodeBlock(code: string, language: string): Promise<string> {
  const shiki = await getShikiHighlighter()
  await ensureLanguageLoaded(shiki, language)
  return highlightCodeSync(shiki, code, language)
}

/**
 * Escape raw > characters in HTML text content.
 * Shiki outputs > without encoding in constructs like arrow functions (=>).
 * This replaces > that appear in text content (after >) but not inside tags.
 *
 * @internal Exported for testing
 */
export function escapeRawGt(html: string): string {
  // Match > that appears after a closing tag or other > (i.e., in text content)
  // Pattern: after </...> or after >, match any > that isn't starting a tag
  return html.replace(/>([^<]*)/g, (match, textContent) => {
    // Encode any > in the text content portion
    const escapedText = textContent.replace(/>/g, '&gt;')
    return `>${escapedText}`
  })
}
