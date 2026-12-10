import 'server-only'

import { Effect } from 'effect'
import { SYNC_LEASE_STALE_MS } from '@roxcoach/bff/core/constants/sync.constants'
import { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import {
    syncIdempotencyKey,
    type SyncTaskPayload,
} from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import { Logger } from '@roxcoach/bff/lib/request-logger'
import {
    CreateSbClientError,
    LyftaConnectionNotFoundError,
    LyftaSyncEnqueueError,
    LyftaSyncInProgressError,
} from '@roxcoach/bff/lib/errors'
import { triggerTask } from '@roxcoach/bff/lib/trigger-client'
import { LYFTA_SYNC_TASK_ID } from '@roxcoach/bff/modules/lyfta/constants'
import {
    finishLyftaSync,
    selectLyftaConnection,
    setLyftaSyncRunId,
    takeLyftaSyncLease,
} from '@roxcoach/bff/modules/lyfta/repositories/lyfta-connections.repository'

type StartLyftaSyncDependencies = {
    createAdminClient: () => ReturnType<typeof createDBAdminClient>
    triggerTask: typeof triggerTask
    now: () => Date
    log?: (props: LogProps) => void
}

const DEFAULT_DEPENDENCIES: StartLyftaSyncDependencies = {
    createAdminClient: createDBAdminClient,
    triggerTask,
    now: () => new Date(),
}

export const startLyftaSync = Effect.fn('startLyftaSync')(function* (
    userId: string,
    dependencies: StartLyftaSyncDependencies = DEFAULT_DEPENDENCIES
) {
    const supabase = yield* Effect.try({
        try: dependencies.createAdminClient,
        catch: () =>
            new CreateSbClientError({
                cause: 'Could not create the Lyfta connection database client',
                error_hash: ErrorCode.LYFTA_CLIENT,
            }),
    })
    const connection = yield* selectLyftaConnection(supabase, userId)
    if (connection === null) {
        return yield* new LyftaConnectionNotFoundError({
            cause: 'No Lyfta connection exists for this user',
            error_hash: ErrorCode.LYFTA_NO_CONNECTION,
        })
    }

    const now = dependencies.now()
    const startedAt = now.toISOString()
    const staleBefore = new Date(now.getTime() - SYNC_LEASE_STALE_MS).toISOString()
    const leaseTaken = yield* takeLyftaSyncLease(supabase, userId, startedAt, staleBefore)
    if (!leaseTaken) {
        return yield* new LyftaSyncInProgressError({
            cause: 'A Lyfta sync is already running for this user',
            error_hash: ErrorCode.LYFTA_SYNC_IN_PROGRESS,
        })
    }

    const payload: SyncTaskPayload = { userId, startedAt }
    const handle = yield* Effect.tryPromise({
        try: () =>
            dependencies.triggerTask(
                LYFTA_SYNC_TASK_ID,
                payload,
                syncIdempotencyKey('lyfta', payload)
            ),
        catch: () =>
            new LyftaSyncEnqueueError({
                cause: 'Could not enqueue the Lyfta sync task',
                error_hash: ErrorCode.LYFTA_SYNC_ENQUEUE,
            }),
    }).pipe(
        Effect.tapError((error) =>
            finishLyftaSync(
                supabase,
                userId,
                startedAt,
                { status: 'failed', errorCode: error.error_hash },
                dependencies.now().toISOString()
            ).pipe(Effect.ignore)
        )
    )

    // The run ID only helps support find the run: the task is already enqueued, so a failed write
    // must not fail the start.
    yield* setLyftaSyncRunId(supabase, userId, startedAt, handle.id).pipe(Effect.ignore)
    yield* Effect.try(() =>
        (dependencies.log ?? Logger)({
            level: 'info',
            prefix: 'lyftaSync',
            message: 'Sync started',
            userId,
            metadata: { runId: handle.id },
        })
    ).pipe(Effect.ignore)
    return { startedAt }
})
