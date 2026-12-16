import 'server-only'

import { createHash } from 'node:crypto'
import { Effect } from 'effect'
import { z } from 'zod'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CorosSessionExpiredError } from '@roxcoach/bff/lib/errors'
import { COROS_CLIENT_NAME, COROS_SCOPES } from '@roxcoach/bff/modules/coros/constants'
import {
    corosResponseError,
    DEFAULT_COROS_DEPS,
    requestCoros,
    type CorosDeps,
} from '@roxcoach/bff/modules/coros/services/coros-request.service'
import type { CorosMetadata, CorosTokens } from '@roxcoach/bff/modules/coros/types'
import { corosMcpUrl, isCorosUrl } from '@roxcoach/bff/modules/coros/utils/coros-url.utils'

type AuthorizeInput = {
    clientId: string
    redirectUri: string
    state: string
    verifier: string
}

type ExchangeInput = {
    clientId: string
    code: string
    verifier: string
    redirectUri: string
}

const corosUrl = z.url().refine(isCorosUrl)

const metadataSchema = z.object({
    issuer: corosUrl,
    authorization_endpoint: corosUrl,
    token_endpoint: corosUrl,
    registration_endpoint: corosUrl,
    revocation_endpoint: corosUrl,
})
const clientSchema = z.object({ client_id: z.string().min(1) })
const tokensSchema = z.object({
    access_token: z.string().min(1),
    refresh_token: z.string().min(1),
    expires_in: z.number().positive(),
})

const readJson = Effect.fn('readCorosJson')(function* <T>(
    response: Response,
    schema: z.ZodType<T>,
    step: string
) {
    if (!response.ok)
        return yield* corosResponseError(`COROS ${step} answered HTTP ${response.status}`)
    const body = yield* Effect.tryPromise({
        try: () => response.json(),
        catch: () => corosResponseError(`COROS ${step} answered invalid JSON`),
    })
    const parsed = schema.safeParse(body)
    if (!parsed.success) return yield* corosResponseError(`COROS ${step} has an unexpected shape`)
    return parsed.data
})

export const discoverCoros = Effect.fn('discoverCoros')(function* (
    origin: string,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) {
    const response = yield* requestCoros(deps, `${origin}/.well-known/oauth-authorization-server`)
    const metadata = yield* readJson(response, metadataSchema, 'discovery')
    return {
        issuer: metadata.issuer,
        authorizationEndpoint: metadata.authorization_endpoint,
        tokenEndpoint: metadata.token_endpoint,
        registrationEndpoint: metadata.registration_endpoint,
        revocationEndpoint: metadata.revocation_endpoint,
    } satisfies CorosMetadata
})

export const registerCorosClient = Effect.fn('registerCorosClient')(function* (
    metadata: CorosMetadata,
    redirectUri: string,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) {
    const response = yield* requestCoros(deps, metadata.registrationEndpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            client_name: COROS_CLIENT_NAME,
            redirect_uris: [redirectUri],
            grant_types: ['authorization_code', 'refresh_token'],
            response_types: ['code'],
            scope: COROS_SCOPES,
            token_endpoint_auth_method: 'none',
        }),
    })
    const client = yield* readJson(response, clientSchema, 'registration')
    return client.client_id
})

export function buildCorosAuthorizeUrl(metadata: CorosMetadata, input: AuthorizeInput): string {
    const url = new URL(metadata.authorizationEndpoint)
    url.search = new URLSearchParams({
        response_type: 'code',
        client_id: input.clientId,
        redirect_uri: input.redirectUri,
        scope: COROS_SCOPES,
        code_challenge: createHash('sha256').update(input.verifier).digest('base64url'),
        code_challenge_method: 'S256',
        resource: corosMcpUrl(metadata.issuer),
        state: input.state,
    }).toString()
    return url.toString()
}

const requestTokens = Effect.fn('requestCorosTokens')(function* (
    metadata: CorosMetadata,
    form: Record<string, string>,
    deps: CorosDeps
) {
    const response = yield* requestCoros(deps, metadata.tokenEndpoint, {
        method: 'POST',
        body: new URLSearchParams(form),
    })
    if (response.status === 400 || response.status === 401) {
        return yield* new CorosSessionExpiredError({
            cause: `COROS refused the grant with HTTP ${response.status}`,
            error_hash: ErrorCode.COROS_SESSION_EXPIRED,
        })
    }
    const tokens = yield* readJson(response, tokensSchema, 'token request')
    return {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresInS: tokens.expires_in,
    } satisfies CorosTokens
})

export const exchangeCorosCode = (
    metadata: CorosMetadata,
    input: ExchangeInput,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) =>
    requestTokens(
        metadata,
        {
            grant_type: 'authorization_code',
            client_id: input.clientId,
            code: input.code,
            code_verifier: input.verifier,
            redirect_uri: input.redirectUri,
        },
        deps
    )

export const refreshCorosTokens = (
    metadata: CorosMetadata,
    clientId: string,
    refreshToken: string,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) =>
    requestTokens(
        metadata,
        { grant_type: 'refresh_token', client_id: clientId, refresh_token: refreshToken },
        deps
    )

export const revokeCorosToken = Effect.fn('revokeCorosToken')(function* (
    metadata: CorosMetadata,
    clientId: string,
    refreshToken: string,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) {
    const response = yield* requestCoros(deps, metadata.revocationEndpoint, {
        method: 'POST',
        body: new URLSearchParams({
            client_id: clientId,
            token: refreshToken,
            token_type_hint: 'refresh_token',
        }),
    })
    if (!response.ok)
        return yield* corosResponseError(`COROS revocation answered HTTP ${response.status}`)
})
