import { defineHandler } from 'nuxt/server'
import { getFeed } from '../../utils/feeds'

export default defineHandler(() => {
  return getFeed().rss2()
})
