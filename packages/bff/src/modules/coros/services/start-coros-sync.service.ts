import 'server-only'

import { Effect } from 'effect'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CorosConnectionNotFoundError, CorosSyncEnqueueError } from '@roxcoach/bff/lib/errors'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import { Logger } from '@roxcoach/bff/lib/request-logger'
import { triggerTask } from '@roxcoach/bff/lib/trigger-client'
import { COROS_SYNC_TASK_ID } from '@roxcoach/bff/modules/coros/constants'
import {
    finishCorosSync,
    selectCorosConnection,
    setCorosSyncRunId,
} from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'
import {
    DEFAULT_COROS_REQUEST_DEPENDENCIES,
    requireCorosEnabled,
    type CorosRequestDependencies,
} from '@roxcoach/bff/modules/coros/services/coros-availability.service'
import { createCorosAdminClient } from '@roxcoach/bff/modules/coros/services/coros-connection.service'
import { takeCorosLease } from '@roxcoach/bff/modules/coros/services/take-coros-lease.service'

type StartDependencies = Pick<
    CorosRequestDependencies,
    'createAdminClient' | 'isEnabled' | 'now'
> & {
    triggerTask: typeof triggerTask
    log: (props: LogProps) => void
}

const DEFAULT_DEPENDENCIES: StartDependencies = {
    ...DEFAULT_COROS_REQUEST_DEPENDENCIES,
    triggerTask,
    log: Logger,
}

export const startCorosSync = Effect.fn('startCorosSync')(function* (
    userId: string,
    dependencies: StartDependencies = DEFAULT_DEPENDENCIES
) {
    yield* requireCorosEnabled(dependencies.isEnabled)
    const supabase = yield* createCorosAdminClient(dependencies)
    const connection = yield* selectCorosConnection(supabase, userId)
    if (connection === null || connection.needsReconnect)
        return yield* new CorosConnectionNotFoundError({
            cause: 'No usable COROS connection exists for this user',
            error_hash: ErrorCode.COROS_NO_CONNECTION,
        })

    const startedAt = yield* takeCorosLease(supabase, userId, dependencies.now())
    const payload: SyncTaskPayload = { userId, startedAt }
    const handle = yield* Effect.tryPromise({
        try: () =>
            dependencies.triggerTask(COROS_SYNC_TASK_ID, payload, `coros:${userId}:${startedAt}`),
        catch: () =>
            new CorosSyncEnqueueError({
                cause: 'Could not start the COROS sync task',
                error_hash: ErrorCode.COROS_SYNC_ENQUEUE,
            }),
    }).pipe(
        Effect.tapError((error) =>
            finishCorosSync(
                supabase,
                userId,
                startedAt,
                { status: 'failed', errorCode: error.error_hash },
                dependencies.now().toISOString()
            ).pipe(Effect.ignore)
        )
    )

    // The run ID only helps support find the run: it already started, so a failed write must not
    // fail the start.
    yield* setCorosSyncRunId(supabase, userId, startedAt, handle.id).pipe(Effect.ignore)
    yield* Effect.try(() =>
        dependencies.log({
            level: 'info',
            prefix: 'corosSync',
            message: 'Sync started',
            userId,
            metadata: { runId: handle.id },
        })
    ).pipe(Effect.ignore)
    return { startedAt }
})
