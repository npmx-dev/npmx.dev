import { describe, expect, it } from 'vite-plus/test'
import { isFormControl, isKeyWithoutModifiers } from '~/utils/input'

const keydown = (key: string, code: string, init?: KeyboardEventInit) =>
  new KeyboardEvent('keydown', { key, code, ...init })

describe('isFormControl', () => {
  it('treats native form controls as handling their own keys', () => {
    expect(isFormControl(document.createElement('select'))).toBe(true)
    expect(isFormControl(document.createElement('textarea'))).toBe(true)

    const textInput = document.createElement('input')
    textInput.type = 'text'
    expect(isFormControl(textInput)).toBe(true)

    const radioInput = document.createElement('input')
    radioInput.type = 'radio'
    expect(isFormControl(radioInput)).toBe(true)
  })

  it('leaves search inputs and non-form elements alone', () => {
    const searchInput = document.createElement('input')
    searchInput.type = 'search'
    expect(isFormControl(searchInput)).toBe(false)

    expect(isFormControl(document.createElement('button'))).toBe(false)
    expect(isFormControl(document.createElement('a'))).toBe(false)
    expect(isFormControl(null)).toBe(false)
  })

  it('detects custom form control containers', () => {
    const group = document.createElement('div')
    group.setAttribute('role', 'radiogroup')
    const child = document.createElement('span')
    group.append(child)

    expect(isFormControl(child)).toBe(true)
  })
})

describe('isKeyWithoutModifiers', () => {
  it.each([
    ['Russian', 'с', 'KeyC', 'c'],
    ['Korean', 'ㅊ', 'KeyC', 'c'],
    ['Greek', 'ψ', 'KeyC', 'c'],
    ['Thai (combining vowel)', 'ิ', 'KeyB', 'b'],
    ['Arabic (two characters)', 'لا', 'KeyB', 'b'],
  ])('matches the physical key on a %s layout', (_layout, key, code, shortcut) => {
    expect(isKeyWithoutModifiers(keydown(key, code), shortcut)).toBe(true)
  })

  it.each([
    ['QWERTY', 'c', 'KeyC'],
    ['Dvorak', 'c', 'KeyI'],
  ])('matches the typed letter on a %s layout', (_layout, key, code) => {
    expect(isKeyWithoutModifiers(keydown(key, code), 'c')).toBe(true)
  })

  it.each([
    ['Dvorak', 'j', 'KeyC', 'c'],
    ['AZERTY', ',', 'KeyM', 'm'],
    ['Turkish F', 'ç', 'KeyB', 'b'],
    ['German (AltGr)', 'µ', 'KeyM', 'm'],
  ])('ignores the physical key on a %s layout', (_layout, key, code, shortcut) => {
    expect(isKeyWithoutModifiers(keydown(key, code), shortcut)).toBe(false)
  })

  it('ignores non-Latin letters with modifiers or during IME composition', () => {
    expect(isKeyWithoutModifiers(keydown('с', 'KeyC', { ctrlKey: true }), 'c')).toBe(false)
    expect(isKeyWithoutModifiers(keydown('С', 'KeyC', { shiftKey: true }), 'c')).toBe(false)
    expect(isKeyWithoutModifiers(keydown('ㅊ', 'KeyC', { isComposing: true }), 'c')).toBe(false)
    expect(isKeyWithoutModifiers(keydown('Process', 'KeyC'), 'c')).toBe(false)
  })
})
