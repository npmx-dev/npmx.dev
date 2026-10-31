import type { RequestEvent } from 'nuxt/server'
import type { SessionData, SessionManager } from 'nitro/h3'
import type { UserServerSession } from '#shared/types/userSession'
import { deleteCookie, getCookie, getRequestHeader, setCookie, useRuntimeConfig } from 'nuxt/server'
import { useSession } from 'nitro/h3'
import {
  CACHE_MAX_AGE_ONE_DAY,
  SESSION_HINT_COOKIE,
  SESSION_HINT_VALUE,
} from '#shared/utils/constants'

const SERVER_SESSION_COOKIE = 'h3'
const SERVER_SESSION_HEADER = 'x-h3-session'
const SESSION_MAX_AGE = CACHE_MAX_AGE_ONE_DAY * 179

function getSessionHintCookieOptions() {
  return {
    httpOnly: false,
    secure: !import.meta.dev && !import.meta.test,
    sameSite: 'lax' as const,
    path: '/',
  }
}

export function hasServerSessionCookie(event: RequestEvent): boolean {
  return Boolean(
    getCookie(event, SERVER_SESSION_COOKIE) || getRequestHeader(event, SERVER_SESSION_HEADER),
  )
}

export function setSessionHintCookie(event: RequestEvent): void {
  setCookie(event, SESSION_HINT_COOKIE, SESSION_HINT_VALUE, {
    ...getSessionHintCookieOptions(),
    maxAge: SESSION_MAX_AGE,
  })
}

export function clearSessionHintCookie(event: RequestEvent): void {
  deleteCookie(event, SESSION_HINT_COOKIE, getSessionHintCookieOptions())
}

export const useServerSession = async (
  event: RequestEvent,
): Promise<SessionManager<UserServerSession & SessionData>> => {
  const config = useRuntimeConfig()

  if (!config.sessionPassword) {
    throw new Error('Session password is not configured')
  }

  return useSession<UserServerSession & SessionData>(event, {
    password: config.sessionPassword,
    maxAge: SESSION_MAX_AGE,
  })
}
