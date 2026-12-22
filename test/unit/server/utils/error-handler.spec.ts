import { createError } from 'nuxt/server'
import { FetchError } from 'ofetch'
import * as v from 'valibot'
import { describe, expect, it } from 'vite-plus/test'
import { handleApiError } from '#server/utils/error-handler'

describe('handleApiError', () => {
  const fallback = { message: 'Something went wrong', statusCode: 500 }

  it('re-throws H3 errors as-is', () => {
    const h3Err = createError({ status: 404, message: 'Not found' })

    expect(() => handleApiError(h3Err, fallback)).toThrow(h3Err)
  })

  it('rebuilds a generic Nuxt error with fallback status while preserving its payload', () => {
    const data = { upstream: 'registry' }
    const original = createError({
      status: 500,
      statusText: 'Server Error',
      message: 'Registry unavailable',
      data,
    })
    let thrown: unknown
    try {
      handleApiError(original, {
        statusCode: 503,
        statusMessage: 'Service Unavailable',
        message: 'Generic fallback message',
      })
    } catch (error) {
      thrown = error
    }
    expect(thrown).toMatchObject({
      status: 503,
      statusText: 'Service Unavailable',
      message: 'Registry unavailable',
      data,
      cause: original,
    })
    expect(thrown).not.toBe(original)
    expect(original.status).toBe(500)
    expect(original.statusText).toBe('Server Error')
  })

  it('throws a 404 with the first issue message for valibot errors', () => {
    const schema = v.object({ name: v.pipe(v.string(), v.minLength(1, 'Name is required')) })

    let valibotError: unknown
    try {
      v.parse(schema, { name: '' })
    } catch (e) {
      valibotError = e
    }

    expect(() => handleApiError(valibotError, fallback)).toThrow(
      expect.objectContaining({ status: 404, message: 'Name is required' }),
    )
  })

  it('throws a fallback error with the given statusCode and message', () => {
    expect(() =>
      handleApiError(new Error('unexpected'), { message: 'Bad gateway', statusCode: 502 }),
    ).toThrow(expect.objectContaining({ status: 502, message: 'Bad gateway' }))
  })

  it('defaults fallback statusCode to 502 when not provided', () => {
    expect(() => handleApiError('some string error', { message: 'Upstream failed' })).toThrow(
      expect.objectContaining({ status: 502, message: 'Upstream failed' }),
    )
  })

  it('uses the custom fallback statusCode when provided', () => {
    expect(() => handleApiError(null, { message: 'Service unavailable', statusCode: 503 })).toThrow(
      expect.objectContaining({ status: 503, message: 'Service unavailable' }),
    )
  })

  describe('FetchError handling', () => {
    it('propagates the upstream statusCode from a FetchError', () => {
      const fetchErr = new FetchError('Not Found')
      fetchErr.statusCode = 404
      fetchErr.statusMessage = 'Not Found'

      expect(() => handleApiError(fetchErr, fallback)).toThrow(
        expect.objectContaining({ status: 404, message: 'Not Found' }),
      )
    })

    it('propagates a 503 statusCode from a FetchError', () => {
      const fetchErr = new FetchError('Service Unavailable')
      fetchErr.statusCode = 503
      fetchErr.statusMessage = 'Service Unavailable'

      expect(() => handleApiError(fetchErr, fallback)).toThrow(
        expect.objectContaining({ status: 503 }),
      )
    })

    it('falls through to the generic fallback when FetchError has no statusCode', () => {
      const fetchErr = new FetchError('Network error')

      expect(() => handleApiError(fetchErr, { message: 'Bad gateway', statusCode: 502 })).toThrow(
        expect.objectContaining({ status: 502, message: 'Bad gateway' }),
      )
    })
  })
})
