import 'server-only'

import { Effect, Schedule } from 'effect'
import { COROS_TOKEN_REFRESH_MARGIN_MS } from '@roxcoach/bff/modules/coros/constants'
import { replaceCorosTokens } from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'
import {
    createCorosAdminClient,
    decryptCoros,
    discoverCorosIssuer,
    encryptCorosTokens,
    type CorosConnectionDependencies,
} from '@roxcoach/bff/modules/coros/services/coros-connection.service'
import { openCorosMcp } from '@roxcoach/bff/modules/coros/services/coros-mcp.service'
import { refreshCorosTokens } from '@roxcoach/bff/modules/coros/services/coros-oauth-api.service'
import type { CorosConnectionRecord, CorosMcpSession } from '@roxcoach/bff/modules/coros/types'

const TOKEN_WRITE_RETRY = { times: 3, schedule: Schedule.exponential('200 millis') }

const refreshAccessToken = Effect.fn('refreshCorosAccessToken')(function* (
    userId: string,
    startedAt: string,
    connection: CorosConnectionRecord,
    dependencies: CorosConnectionDependencies
) {
    const { api, encryptionKey, now } = dependencies
    const refreshToken = yield* decryptCoros(connection.encryptedRefreshToken, encryptionKey)
    const metadata = yield* discoverCorosIssuer(connection.issuer, api)
    const tokens = yield* refreshCorosTokens(metadata, connection.clientId, refreshToken, api)
    const encrypted = yield* encryptCorosTokens(tokens, encryptionKey, now())
    const supabase = yield* createCorosAdminClient(dependencies)
    // COROS already replaced the old refresh token: losing this write would cost the connection.
    const stored = yield* replaceCorosTokens(supabase, userId, startedAt, encrypted).pipe(
        Effect.retry(TOKEN_WRITE_RETRY)
    )
    return stored ? tokens.accessToken : null
})

// Null when the run lost its lease while the token was being refreshed.
export const openCorosSession = Effect.fn('openCorosSession')(function* (
    userId: string,
    startedAt: string,
    connection: CorosConnectionRecord,
    dependencies: CorosConnectionDependencies
) {
    const remainingMs = Date.parse(connection.accessTokenExpiresAt) - dependencies.now().getTime()
    const accessToken =
        remainingMs > COROS_TOKEN_REFRESH_MARGIN_MS
            ? yield* decryptCoros(connection.encryptedAccessToken, dependencies.encryptionKey)
            : yield* refreshAccessToken(userId, startedAt, connection, dependencies)
    if (accessToken === null) return null

    const session: CorosMcpSession = { issuer: connection.issuer, accessToken, userId }
    yield* openCorosMcp(session, dependencies.api)
    return session
})
