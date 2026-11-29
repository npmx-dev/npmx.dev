import process from 'node:process'
import { defineConfig } from '@playwright/test'

const port = 5679
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: import.meta.dirname,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  timeout: 60_000,
  webServer: {
    command: `node ${import.meta.dirname}/serve.ts`,
    url: baseURL,
    env: { PORT: String(port) },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  use: { baseURL },
})
