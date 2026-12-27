export const noCorrect = {
  autocapitalize: 'off',
  autocomplete: 'off',
  autocorrect: 'off',
  spellcheck: 'false',
} as const

/**
 * Check if an event target is an editable element (input, textarea, or contenteditable).
 * Useful for keyboard shortcut handlers that should not trigger when the user is typing.
 */
export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
}

/**
 * Check if an event target is a form control that handles its own keyboard interactions.
 * Text inputs, textareas, selects and radio/checkbox groups use arrow keys natively, so
 * global result navigation should leave those keys alone. Search inputs stay exempt because
 * they act as comboboxes.
 */
export function isFormControl(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false
  if (isEditableElement(target)) {
    return !(target instanceof HTMLInputElement && target.type === 'search')
  }
  return Boolean(target.closest('select, [role="combobox"], [role="listbox"], [role="radiogroup"]'))
}

/** Letters of a specific non-Latin script. Named keys (`Enter`, `Process`) are Latin, symbols are Common. */
const NON_LATIN_KEY_RE = /^[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+$/u

/**
 * Check if a keyboard event matches a specific key, ignoring modifier keys.
 * Non-Latin layouts can't type Latin letters, so those fall back to the physical key. Latin
 * layouts (Dvorak, AZERTY, Turkish F) don't, as their letters sit on different physical keys.
 */
export function isShortcutKey(event: KeyboardEvent, key: string): boolean {
  // `event.key` can be undefined
  const pressed = event.key ?? ''
  if (pressed.toLowerCase() === key.toLowerCase()) return true
  return (
    !event.isComposing && NON_LATIN_KEY_RE.test(pressed) && event.code === `Key${key.toUpperCase()}`
  )
}

/**
 * Check if a keyboard event matches a specific key without any modifier keys.
 */
export function isKeyWithoutModifiers(event: KeyboardEvent, key: string): boolean {
  return (
    isShortcutKey(event, key) &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  )
}

export const DATE_INPUT_MAX = '9999-12-31'

/** Attributes to prevent password managers from recognizing an input as a password field. */
export const noPasswordManager = {
  /* ProtonPass, https://stackoverflow.com/a/51272839 */
  ['data-protonpass-ignore']: 'true',
  /* LastPass, https://stackoverflow.com/a/51272839 */
  ['data-lpignore']: 'true',
  /* 1Password, https://stackoverflow.com/a/51272839 */
  ['data-1p-ignore']: 'true',
  /* Bitwarden, https://stackoverflow.com/questions/41945535/html-disable-password-manager#comment139327111_51272839 */
  ['data-bwignore']: 'true',
} as const
