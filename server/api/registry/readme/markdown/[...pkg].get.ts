import type { RequestEvent } from 'nuxt/server'
import { defineHandler, getRouterParam } from 'nuxt/server'
import { resolvePackageReadmeSource } from '#server/utils/readme-loaders'
import { ERROR_NPM_FETCH_FAILED } from '#shared/utils/constants'

export default defineHandler(async function getMarkdownReadme(event: RequestEvent) {
  try {
    const packagePath = getRouterParam(event, 'pkg') ?? ''
    return await resolvePackageReadmeSource(packagePath)
  } catch (error: unknown) {
    handleApiError(error, {
      statusCode: 502,
      message: ERROR_NPM_FETCH_FAILED,
    })
  }
})
