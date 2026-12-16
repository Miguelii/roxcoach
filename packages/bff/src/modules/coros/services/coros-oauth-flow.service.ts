import 'server-only'

import { createHash, randomBytes } from 'node:crypto'
import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CorosOAuthStateError } from '@roxcoach/bff/lib/errors'
import {
    COROS_GATEWAY_ORIGIN,
    COROS_OAUTH_STATE_TTL_MS,
} from '@roxcoach/bff/modules/coros/constants'
import { upsertCorosConnection } from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'
import {
    consumeCorosOAuthState,
    replaceCorosOAuthState,
} from '@roxcoach/bff/modules/coros/repositories/coros-oauth-states.repository'
import {
    DEFAULT_COROS_REQUEST_DEPENDENCIES,
    requireCorosEnabled,
    type CorosRequestDependencies,
} from '@roxcoach/bff/modules/coros/services/coros-availability.service'
import {
    createCorosAdminClient,
    decryptCoros,
    discoverCorosIssuer,
    encryptCoros,
    encryptCorosTokens,
} from '@roxcoach/bff/modules/coros/services/coros-connection.service'
import {
    buildCorosAuthorizeUrl,
    discoverCoros,
    exchangeCorosCode,
    registerCorosClient,
} from '@roxcoach/bff/modules/coros/services/coros-oauth-api.service'

export type CorosCallback = { state: string | null; code: string | null; denied: boolean }

const hashState = (state: string) => createHash('sha256').update(state).digest('hex')

const stateError = (cause: string) =>
    new CorosOAuthStateError({ cause, error_hash: ErrorCode.COROS_OAUTH_STATE })

export const startCorosAuthorization = Effect.fn('startCorosAuthorization')(function* (
    user: User,
    redirectUri: string,
    dependencies: CorosRequestDependencies = DEFAULT_COROS_REQUEST_DEPENDENCIES
) {
    yield* requireCorosEnabled(dependencies.isEnabled)
    const verifier = randomBytes(48).toString('base64url')
    const state = randomBytes(32).toString('base64url')
    const encryptedVerifier = yield* encryptCoros(verifier, dependencies.encryptionKey)

    const metadata = yield* discoverCoros(COROS_GATEWAY_ORIGIN, dependencies.api)
    const clientId = yield* registerCorosClient(metadata, redirectUri, dependencies.api)

    const supabase = yield* createCorosAdminClient(dependencies)
    yield* replaceCorosOAuthState(supabase, user.id, {
        stateHash: hashState(state),
        issuer: metadata.issuer,
        clientId,
        encryptedVerifier,
        expiresAt: new Date(dependencies.now().getTime() + COROS_OAUTH_STATE_TTL_MS).toISOString(),
    })
    return buildCorosAuthorizeUrl(metadata, { clientId, redirectUri, state, verifier })
})

// The state is consumed before anything else, so every outcome, a refusal included, spends it.
export const completeCorosAuthorization = Effect.fn('completeCorosAuthorization')(function* (
    user: User,
    callback: CorosCallback,
    redirectUri: string,
    dependencies: CorosRequestDependencies = DEFAULT_COROS_REQUEST_DEPENDENCIES
) {
    yield* requireCorosEnabled(dependencies.isEnabled)
    if (callback.state === null) return yield* stateError('The callback has no state')

    const supabase = yield* createCorosAdminClient(dependencies)
    const pending = yield* consumeCorosOAuthState(supabase, user.id, hashState(callback.state))
    if (pending === null) return yield* stateError('The state is unknown or already used')
    if (Date.parse(pending.expiresAt) <= dependencies.now().getTime())
        return yield* stateError('The state has expired')
    if (callback.denied) return 'denied' as const
    if (callback.code === null) return yield* stateError('The callback has no code')

    const verifier = yield* decryptCoros(pending.encryptedVerifier, dependencies.encryptionKey)
    const metadata = yield* discoverCorosIssuer(pending.issuer, dependencies.api)
    const tokens = yield* exchangeCorosCode(
        metadata,
        { clientId: pending.clientId, code: callback.code, verifier, redirectUri },
        dependencies.api
    )
    const encrypted = yield* encryptCorosTokens(
        tokens,
        dependencies.encryptionKey,
        dependencies.now()
    )
    yield* upsertCorosConnection(
        supabase,
        user.id,
        { issuer: pending.issuer, clientId: pending.clientId },
        encrypted
    )
    return 'connected' as const
})
