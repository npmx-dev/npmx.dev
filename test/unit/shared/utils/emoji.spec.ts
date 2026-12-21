import { describe, expect, it } from 'vite-plus/test'
import { convertEmojiShortcodes } from '#shared/utils/emoji'

describe('convertEmojiShortcodes', () => {
  it('converts :1234: to emoji', () => {
    expect(convertEmojiShortcodes(':1234:')).toBe('🔢')
  })

  it('converts several shortcodes in one text', () => {
    expect(convertEmojiShortcodes('a :1234: b :100: c')).toBe('a 🔢 b 💯 c')
  })

  it('leaves unknown shortcodes untouched', () => {
    expect(convertEmojiShortcodes(':not_an_emoji:')).toBe(':not_an_emoji:')
  })

  it('leaves text without shortcodes untouched', () => {
    expect(convertEmojiShortcodes('time is 10:30:15 today')).toBe('time is 10:30:15 today')
  })
})
