import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    CorosConfigurationError,
    CorosCredentialError,
    CreateSbClientError,
} from '@roxcoach/bff/lib/errors'
import { COROS_REVOCATION_TIMEOUT_MS } from '@roxcoach/bff/modules/coros/constants'
import {
    deleteCorosConnection,
    selectCorosConnection,
} from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'
import {
    discoverCoros,
    revokeCorosToken,
} from '@roxcoach/bff/modules/coros/services/coros-oauth-api.service'
import {
    corosResponseError,
    DEFAULT_COROS_DEPS,
    type CorosDeps,
} from '@roxcoach/bff/modules/coros/services/coros-request.service'
import type {
    CorosConnectionRecord,
    CorosEncryptedTokens,
    CorosTokens,
} from '@roxcoach/bff/modules/coros/types'
import {
    decryptCorosSecret,
    encryptCorosSecret,
} from '@roxcoach/bff/modules/coros/utils/credentials.utils'
import { ProviderEncryptionEnv } from '@roxcoach/env/provider-encryption.env'

export type CorosConnectionDependencies = {
    createAdminClient: () => ReturnType<typeof createDBAdminClient>
    encryptionKey: string | undefined
    api: CorosDeps
    now: () => Date
}

export const DEFAULT_COROS_CONNECTION_DEPENDENCIES: CorosConnectionDependencies = {
    createAdminClient: createDBAdminClient,
    encryptionKey: ProviderEncryptionEnv.NEXT_COROS_ENCRYPTION_KEY,
    api: DEFAULT_COROS_DEPS,
    now: () => new Date(),
}

export const corosConfigurationError = (cause: string) =>
    new CorosConfigurationError({ cause, error_hash: ErrorCode.COROS_CONFIGURATION })

export const createCorosAdminClient = (
    dependencies: Pick<CorosConnectionDependencies, 'createAdminClient'>
) =>
    Effect.try({
        try: dependencies.createAdminClient,
        catch: () =>
            new CreateSbClientError({
                cause: 'Could not create the COROS connection database client',
                error_hash: ErrorCode.COROS_CLIENT,
            }),
    })

const requireEncryptionKey = (key: string | undefined) =>
    key === undefined
        ? Effect.fail(corosConfigurationError('The COROS encryption key is not configured'))
        : Effect.succeed(key)

export const encryptCoros = Effect.fn('encryptCoros')(function* (
    plain: string,
    encryptionKey: string | undefined
) {
    const key = yield* requireEncryptionKey(encryptionKey)
    return yield* Effect.try({
        try: () => encryptCorosSecret(plain, key),
        catch: () => corosConfigurationError('Could not encrypt a COROS credential'),
    })
})

export const decryptCoros = Effect.fn('decryptCoros')(function* (
    payload: string,
    encryptionKey: string | undefined
) {
    const key = yield* requireEncryptionKey(encryptionKey)
    return yield* Effect.try({
        try: () => decryptCorosSecret(payload, key),
        catch: () =>
            new CorosCredentialError({
                cause: 'A stored COROS credential could not be decrypted',
                error_hash: ErrorCode.COROS_CREDENTIAL,
            }),
    })
})

export const encryptCorosTokens = Effect.fn('encryptCorosTokens')(function* (
    tokens: CorosTokens,
    encryptionKey: string | undefined,
    now: Date
) {
    const encrypted: CorosEncryptedTokens = {
        encryptedAccessToken: yield* encryptCoros(tokens.accessToken, encryptionKey),
        encryptedRefreshToken: yield* encryptCoros(tokens.refreshToken, encryptionKey),
        accessTokenExpiresAt: new Date(now.getTime() + tokens.expiresInS * 1000).toISOString(),
    }
    return encrypted
})

// A client ID and its tokens are only valid in the region that issued them.
export const discoverCorosIssuer = Effect.fn('discoverCorosIssuer')(function* (
    issuer: string,
    api: CorosDeps
) {
    const metadata = yield* discoverCoros(new URL(issuer).origin, api)
    if (metadata.issuer !== issuer)
        return yield* corosResponseError('COROS answered with another issuer')
    return metadata
})

const revokeConnection = Effect.fn('revokeCorosConnection')(function* (
    connection: CorosConnectionRecord,
    dependencies: CorosConnectionDependencies
) {
    const refreshToken = yield* decryptCoros(
        connection.encryptedRefreshToken,
        dependencies.encryptionKey
    )
    const metadata = yield* discoverCorosIssuer(connection.issuer, dependencies.api)
    yield* revokeCorosToken(metadata, connection.clientId, refreshToken, dependencies.api)
})

// The local credentials go first: an unreachable COROS must never keep the athlete connected.
export const disconnectCoros = Effect.fn('disconnectCoros')(function* (
    user: User,
    dependencies: CorosConnectionDependencies = DEFAULT_COROS_CONNECTION_DEPENDENCIES
) {
    const supabase = yield* createCorosAdminClient(dependencies)
    const connection = yield* selectCorosConnection(supabase, user.id).pipe(
        Effect.catchTag('CorosConnectionParseError', () => Effect.succeed(null))
    )
    yield* deleteCorosConnection(supabase, user.id)
    if (connection === null) return
    yield* revokeConnection(connection, dependencies).pipe(
        Effect.timeoutOption(COROS_REVOCATION_TIMEOUT_MS),
        Effect.ignore
    )
})
