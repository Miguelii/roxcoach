import 'server-only'

import { Effect } from 'effect'
import type { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import { selectColumns } from '@roxcoach/bff/core/db/columns'
import { DbTables } from '@roxcoach/bff/core/db/tables'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CorosConnectionWriteError } from '@roxcoach/bff/lib/errors'
import type { CorosOAuthState } from '@roxcoach/bff/modules/coros/types'

type AdminClient = ReturnType<typeof createDBAdminClient>

const writeError = (cause: string) =>
    new CorosConnectionWriteError({ cause, error_hash: ErrorCode.COROS_CONNECTION_WRITE })

export const replaceCorosOAuthState = Effect.fn('replaceCorosOAuthState')(function* (
    supabase: AdminClient,
    userId: string,
    state: CorosOAuthState
) {
    const { error } = yield* Effect.tryPromise({
        try: () =>
            supabase.from(DbTables.COROS_OAUTH_STATES).upsert(
                {
                    user_id: userId,
                    state_hash: state.stateHash,
                    issuer: state.issuer,
                    client_id: state.clientId,
                    encrypted_verifier: state.encryptedVerifier,
                    expires_at: state.expiresAt,
                },
                { onConflict: 'user_id' }
            ),
        catch: (cause) => writeError(String(cause)),
    })
    if (error) return yield* writeError(`${error.code}: ${error.message}`)
})

// One atomic delete that returns the row, so of two callbacks with the same state only one gets it.
export const consumeCorosOAuthState = Effect.fn('consumeCorosOAuthState')(function* (
    supabase: AdminClient,
    userId: string,
    stateHash: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.COROS_OAUTH_STATES)
                .delete()
                .eq('user_id', userId)
                .eq('state_hash', stateHash)
                .select(
                    selectColumns(DbTables.COROS_OAUTH_STATES, [
                        'state_hash',
                        'issuer',
                        'client_id',
                        'encrypted_verifier',
                        'expires_at',
                    ])
                )
                .maybeSingle(),
        catch: (cause) => writeError(String(cause)),
    })
    if (error) return yield* writeError(`${error.code}: ${error.message}`)
    if (data === null) return null
    const state: CorosOAuthState = {
        stateHash: data.state_hash,
        issuer: data.issuer,
        clientId: data.client_id,
        encryptedVerifier: data.encrypted_verifier,
        expiresAt: data.expires_at,
    }
    return state
})
