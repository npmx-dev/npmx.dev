import { describe, expect, it } from 'vite-plus/test'
import { isFormControl } from '~/utils/input'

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
