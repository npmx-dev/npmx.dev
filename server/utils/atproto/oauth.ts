import type {
  OAuthClientMetadata,
  OAuthRedirectUri,
  OAuthSession,
  WebUri,
} from '@atproto/oauth-client-node'
import type { SessionManager } from 'nitro/h3'
import type { RequestEvent } from 'nuxt/server'
import type { UserServerSession } from '#shared/types/userSession'
import { JoseKey, Keyset, oauthRedirectUriSchema, webUriSchema } from '@atproto/oauth-client-node'
import { NodeOAuthClient, AtprotoDohHandleResolver } from '@atproto/oauth-client-node'
import { createError, defineHandler, useRuntimeConfig } from 'nuxt/server'
// @ts-expect-error virtual file from oauth module
import { clientUri } from '#oauth/config'
import { getOAuthLock } from '#server/utils/atproto/lock'
import { oauthFetch, pdsFetch } from '#server/utils/atproto/pds-fetch'
import { useOAuthStorage } from '#server/utils/atproto/storage'
import {
  clearSessionHintCookie,
  hasServerSessionCookie,
  useServerSession,
} from '#server/utils/server-session'
import {
  COLLECTIONS_SCOPE,
  FOLLOWS_SCOPE,
  LIKES_SCOPE,
  PROFILE_SCOPE,
} from '#shared/utils/constants'

// TODO: If you add writing a new record you will need to add a scope for it
export const scope = `atproto ${LIKES_SCOPE} ${PROFILE_SCOPE} ${COLLECTIONS_SCOPE} ${FOLLOWS_SCOPE}`

/**
 * Resolves a did to a handle via DoH or via the http website calls
 */
const handleResolver = new AtprotoDohHandleResolver({
  dohEndpoint: 'https://cloudflare-dns.com/dns-query',
  // Well-known handle resolution fetches https://<handle>/.well-known/atproto-did.
  fetch: pdsFetch,
})

/**
 * Generates the OAuth client metadata. pkAlg is used to signify that the OAuth client is confidential
 */
export function getOauthClientMetadata(pkAlg: string | undefined = undefined): OAuthClientMetadata {
  const redirect_uri: OAuthRedirectUri = oauthRedirectUriSchema.parse(
    `${clientUri}/api/auth/atproto`,
  )

  const client_id =
    import.meta.dev || import.meta.test
      ? `http://localhost?redirect_uri=${encodeURIComponent(redirect_uri)}&scope=${encodeURIComponent(scope)}`
      : `${clientUri}/oauth-client-metadata.json`

  const jwks_uri: WebUri | undefined = pkAlg
    ? webUriSchema.parse(`${clientUri}/.well-known/jwks.json`)
    : undefined

  return {
    client_name: 'npmx.dev',
    client_id,
    client_uri: clientUri,
    logo_uri: webUriSchema.parse(`${clientUri}/logo-icon.svg`),
    scope,
    redirect_uris: [redirect_uri],
    grant_types: ['authorization_code', 'refresh_token'],
    application_type: 'web',
    dpop_bound_access_tokens: true,
    response_types: ['code'],
    subject_type: 'public',
    authorization_signed_response_alg: 'RS256',
    // confidential client values
    token_endpoint_auth_method: pkAlg ? 'private_key_jwt' : 'none',
    jwks_uri,
    token_endpoint_auth_signing_alg: pkAlg,
  }
}

type EventHandlerWithOAuthSession<D> = (
  event: RequestEvent,
  session: OAuthSession | undefined,
  serverSession: SessionManager<UserServerSession> | undefined,
) => Promise<D>

export async function getNodeOAuthClient(): Promise<NodeOAuthClient> {
  const { stateStore, sessionStore } = useOAuthStorage()

  // These are optional and not expected or can be used easily in local development, only in production
  const keyset = await loadJWKs()
  const pk = keyset?.findPrivateKey({ usage: 'sign' })
  const clientMetadata = getOauthClientMetadata(pk?.alg)

  return new NodeOAuthClient({
    stateStore,
    sessionStore,
    clientMetadata,
    requestLock: getOAuthLock(),
    handleResolver,
    keyset,
    // Resolves user-supplied identifiers (e.g. `did:web:internal-host`) and
    // fetches their OAuth metadata, so it must be SSRF-safe.
    fetch: oauthFetch,
    // Local dev may run an http PDS.
    allowHttp: !!import.meta.dev,
  })
}

export async function loadJWKs(): Promise<Keyset | undefined> {
  // If we ever need to add multiple JWKs to rotate keys we will need to add a new one
  // under a new variable and update here
  const jwkOne = useRuntimeConfig().oauthJwkOne
  if (!jwkOne) return undefined

  // For multiple keys if we need to rotate
  // const keys = await Promise.all([JoseKey.fromImportable(jwkOne)])

  const keys = await JoseKey.fromImportable(jwkOne)
  return new Keyset([keys])
}

async function getOAuthSession(event: RequestEvent): Promise<{
  oauthSession: OAuthSession | undefined
  serverSession: SessionManager<UserServerSession> | undefined
}> {
  if (!hasServerSessionCookie(event)) {
    return { oauthSession: undefined, serverSession: undefined }
  }

  const serverSession = await useServerSession(event)

  try {
    const currentSession = serverSession.data
    // TODO (jg): why can a session be `{}`?
    if (!currentSession || !currentSession.public?.did) {
      return { oauthSession: undefined, serverSession }
    }

    const oauthSession = await event.context.oauthClient!.restore(currentSession.public.did)
    return { oauthSession, serverSession }
  } catch (error) {
    // Log error safely without using util.inspect on potentially problematic objects
    // The @atproto library creates error objects with getters that crash Node's util.inspect
    // eslint-disable-next-line no-console
    console.error(
      '[oauth] Failed to get session:',
      error instanceof Error ? error.message : 'Unknown error',
    )
    return { oauthSession: undefined, serverSession }
  }
}

/**
 * Throws if the logged in OAuth Session does not have the required scopes.
 * As we add new scopes we need to check if the client has the ability to use it.
 * If not need to let the client know to redirect the user to the PDS to upgrade their scopes.
 * @param oAuthSession - The current OAuth session from the event
 * @param requiredScopes - The required scope you are checking if you can use
 */
export async function throwOnMissingOAuthScope(oAuthSession: OAuthSession, requiredScopes: string) {
  const tokenInfo = await oAuthSession.getTokenInfo()
  if (!tokenInfo.scope.includes(requiredScopes)) {
    throw createError({
      status: 403,
      message: ERROR_NEED_REAUTH,
    })
  }
}

export function eventHandlerWithOAuthSession<D>(
  handler: EventHandlerWithOAuthSession<D>,
  // For public reads, where a lost session should just mean signed out
  { optional = false }: { optional?: boolean } = {},
) {
  return defineHandler(async event => {
    const { oauthSession, serverSession } = await getOAuthSession(event)
    const publicData = serverSession?.data.public
    // User was authenticated at one point, but was not able to restore
    // the session to the PDS
    if (!oauthSession && publicData) {
      // cleans up our server side session store
      await serverSession?.clear()
      clearSessionHintCookie(event)
      if (optional) return await handler(event, undefined, serverSession)
      throw createError({
        status: 401,
        message: 'User needs to re authenticate',
      })
    }

    return await handler(event, oauthSession, serverSession)
  })
}
