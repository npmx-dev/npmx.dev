import type { ErrorOptions } from '#shared/types/error'
import { createError, isNuxtError } from 'nuxt/server'
import { FetchError } from 'ofetch'
import * as v from 'valibot'

/**
 * Generic error handler for Nitro routes
 * Handles H3 errors, Valibot, and fallbacks in that order
 */
export function handleApiError(error: unknown, fallback: ErrorOptions): never {
  // If already a known Nuxt/H3 Error, apply fallback only when the error has a generic 500 status
  if (isNuxtError(error)) {
    const status = error.status === 500 && fallback.statusCode ? fallback.statusCode : error.status
    const statusText =
      error.statusText === 'Server Error' && fallback.statusMessage
        ? fallback.statusMessage
        : error.statusText
    if (status !== error.status || statusText !== error.statusText) {
      throw createError({
        status,
        statusText,
        message: error.message,
        data: error.data,
        cause: error,
      })
    }
    throw error
  }

  if (error instanceof FetchError && error.statusCode) {
    throw createError({
      status: error.statusCode,
      statusText: error.statusMessage,
      message: error.message,
    })
  }

  // Handle Valibot validation errors
  if (v.isValiError(error)) {
    throw createError({
      // TODO: throwing 404 rather than 400 as it's cacheable
      status: 404,
      message: error.issues[0].message,
    })
  }

  // Generic fallback
  throw createError({
    status: fallback.statusCode ?? 502,
    statusText: fallback.statusMessage,
    message: fallback.message,
  })
}
