import 'server-only'

import { Effect } from 'effect'
import { z } from 'zod'
import type { CorosSyncResult } from '@roxcoach/bff/core/constants/coros.constants'
import type { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import { selectColumns } from '@roxcoach/bff/core/db/columns'
import type { Database } from '@roxcoach/bff/core/db/database.types'
import { DbTables } from '@roxcoach/bff/core/db/tables'
import type { SyncOutcome } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    CorosConnectionParseError,
    CorosConnectionQueryError,
    CorosConnectionWriteError,
} from '@roxcoach/bff/lib/errors'
import type {
    CorosClient,
    CorosConnectionRecord,
    CorosEncryptedTokens,
} from '@roxcoach/bff/modules/coros/types'

type AdminClient = ReturnType<typeof createDBAdminClient>
type ReturnedError = { code: string; message: string }
type ConnectionUpdate = Database['roxcoach']['Tables']['coros_connections']['Update']

const OWNER_COLUMN = selectColumns(DbTables.COROS_CONNECTIONS, ['user_id'])
const SELECT_COLUMNS = selectColumns(DbTables.COROS_CONNECTIONS, [
    'issuer',
    'client_id',
    'encrypted_access_token',
    'encrypted_refresh_token',
    'access_token_expires_at',
    'needs_reconnect',
    'synced_through',
    'last_synced_at',
    'sync_status',
    'sync_started_at',
    'sync_finished_at',
    'sync_result',
    'sync_error',
])
const connectionRowSchema = z.object({
    issuer: z.string().min(1),
    client_id: z.string().min(1),
    encrypted_access_token: z.string().min(1),
    encrypted_refresh_token: z.string().min(1),
    access_token_expires_at: z.string(),
    needs_reconnect: z.boolean(),
    synced_through: z.string().nullable(),
    last_synced_at: z.string().nullable(),
    sync_status: z.string(),
    sync_started_at: z.string().nullable(),
    sync_finished_at: z.string().nullable(),
    sync_result: z.unknown(),
    sync_error: z.string().nullable(),
})

const IDLE_SYNC_STATE = {
    sync_status: 'idle',
    sync_started_at: null,
    sync_finished_at: null,
    sync_run_id: null,
    sync_result: null,
    sync_error: null,
} as const

const describeError = (error: ReturnedError) => `${error.code}: ${error.message}`

const queryError = (cause: string) =>
    new CorosConnectionQueryError({ cause, error_hash: ErrorCode.COROS_CONNECTION_QUERY })

const writeError = (cause: string, error_hash = ErrorCode.COROS_CONNECTION_WRITE) =>
    new CorosConnectionWriteError({ cause, error_hash })

const tokenColumns = (tokens: CorosEncryptedTokens) => ({
    encrypted_access_token: tokens.encryptedAccessToken,
    encrypted_refresh_token: tokens.encryptedRefreshToken,
    access_token_expires_at: tokens.accessTokenExpiresAt,
})

export const selectCorosConnection = Effect.fn('selectCorosConnection')(function* (
    supabase: AdminClient,
    userId: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.COROS_CONNECTIONS)
                .select(SELECT_COLUMNS)
                .eq('user_id', userId)
                .maybeSingle(),
        catch: (cause) => queryError(String(cause)),
    })
    if (error) return yield* queryError(describeError(error))
    if (data === null) return null

    const parsed = connectionRowSchema.safeParse(data)
    if (!parsed.success)
        return yield* new CorosConnectionParseError({
            cause: `Row failed schema validation: ${parsed.error.issues.map((issue) => issue.path.join('.')).join(', ')}`,
            error_hash: ErrorCode.COROS_CONNECTION_PARSE,
        })

    const row = parsed.data
    const record: CorosConnectionRecord = {
        issuer: row.issuer,
        clientId: row.client_id,
        encryptedAccessToken: row.encrypted_access_token,
        encryptedRefreshToken: row.encrypted_refresh_token,
        accessTokenExpiresAt: row.access_token_expires_at,
        needsReconnect: row.needs_reconnect,
        syncedThrough: row.synced_through,
        lastSyncedAt: row.last_synced_at,
        sync: {
            sync_status: row.sync_status,
            sync_started_at: row.sync_started_at,
            sync_finished_at: row.sync_finished_at,
            sync_result: row.sync_result,
            sync_error: row.sync_error,
        },
    }
    return record
})

// The new authorization may belong to another COROS account, so the checkpoint starts over.
export const upsertCorosConnection = Effect.fn('upsertCorosConnection')(function* (
    supabase: AdminClient,
    userId: string,
    client: CorosClient,
    tokens: CorosEncryptedTokens
) {
    const { error } = yield* Effect.tryPromise({
        try: () =>
            supabase.from(DbTables.COROS_CONNECTIONS).upsert(
                {
                    user_id: userId,
                    issuer: client.issuer,
                    client_id: client.clientId,
                    ...tokenColumns(tokens),
                    needs_reconnect: false,
                    synced_through: null,
                    last_synced_at: null,
                    ...IDLE_SYNC_STATE,
                },
                { onConflict: 'user_id' }
            ),
        catch: (cause) => writeError(String(cause)),
    })
    if (error) return yield* writeError(describeError(error))
})

// Compare-and-set of the sync lease: takes it only when no sync is running or the running one
// started before `staleBeforeIso`. True when this call took it.
export const takeCorosSyncLease = Effect.fn('takeCorosSyncLease')(function* (
    supabase: AdminClient,
    userId: string,
    startedAtIso: string,
    staleBeforeIso: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.COROS_CONNECTIONS)
                .update({
                    ...IDLE_SYNC_STATE,
                    sync_status: 'running',
                    sync_started_at: startedAtIso,
                })
                .eq('user_id', userId)
                .or(`sync_status.neq.running,sync_started_at.lt.${staleBeforeIso}`)
                .select(OWNER_COLUMN)
                .maybeSingle(),
        catch: (cause) => writeError(String(cause), ErrorCode.COROS_SYNC_LEASE),
    })
    if (error) return yield* writeError(describeError(error), ErrorCode.COROS_SYNC_LEASE)
    return data !== null
})

// False when no row matched: the run lost its lease (reconnected, disconnected or taken over), so it
// must never overwrite the newer state.
const updateWhileLeased = Effect.fn('updateCorosWhileLeased')(function* (
    supabase: AdminClient,
    userId: string,
    startedAtIso: string,
    update: ConnectionUpdate
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.COROS_CONNECTIONS)
                .update(update)
                .eq('user_id', userId)
                .eq('sync_started_at', startedAtIso)
                .eq('sync_status', 'running')
                .select(OWNER_COLUMN)
                .maybeSingle(),
        catch: (cause) => writeError(String(cause), ErrorCode.COROS_SYNC_LEASE),
    })
    if (error) return yield* writeError(describeError(error), ErrorCode.COROS_SYNC_LEASE)
    return data !== null
})

export const replaceCorosTokens = (
    supabase: AdminClient,
    userId: string,
    startedAtIso: string,
    tokens: CorosEncryptedTokens
) => updateWhileLeased(supabase, userId, startedAtIso, tokenColumns(tokens))

export const requireCorosReconnect = (
    supabase: AdminClient,
    userId: string,
    startedAtIso: string
) => updateWhileLeased(supabase, userId, startedAtIso, { needs_reconnect: true })

export const saveCorosCheckpoint = (
    supabase: AdminClient,
    userId: string,
    startedAtIso: string,
    syncedThrough: string
) => updateWhileLeased(supabase, userId, startedAtIso, { synced_through: syncedThrough })

export const setCorosSyncRunId = (
    supabase: AdminClient,
    userId: string,
    startedAtIso: string,
    runId: string
) => updateWhileLeased(supabase, userId, startedAtIso, { sync_run_id: runId })

export const finishCorosSync = (
    supabase: AdminClient,
    userId: string,
    startedAtIso: string,
    outcome: SyncOutcome<CorosSyncResult>,
    finishedAtIso: string
) =>
    updateWhileLeased(supabase, userId, startedAtIso, {
        sync_status: outcome.status,
        sync_finished_at: finishedAtIso,
        ...(outcome.status === 'succeeded'
            ? { sync_result: outcome.result, sync_error: null, last_synced_at: finishedAtIso }
            : { sync_result: null, sync_error: outcome.errorCode }),
    })

export const resetCorosCheckpoint = (supabase: AdminClient, userId: string, startedAtIso: string) =>
    updateWhileLeased(supabase, userId, startedAtIso, {
        synced_through: null,
        last_synced_at: null,
    })

export const releaseCorosClearLease = (
    supabase: AdminClient,
    userId: string,
    startedAtIso: string
) => updateWhileLeased(supabase, userId, startedAtIso, IDLE_SYNC_STATE)

export const deleteCorosConnection = Effect.fn('deleteCorosConnection')(function* (
    supabase: AdminClient,
    userId: string
) {
    const { error } = yield* Effect.tryPromise({
        try: () => supabase.from(DbTables.COROS_CONNECTIONS).delete().eq('user_id', userId),
        catch: (cause) => writeError(String(cause)),
    })
    if (error) return yield* writeError(describeError(error))
})
