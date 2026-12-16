import 'server-only'

import { Effect } from 'effect'
import type { CorosSyncResult } from '@roxcoach/bff/core/constants/coros.constants'
import { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import type { SyncOutcome, SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import { persistLog } from '@roxcoach/bff/lib/server-logger'
import { finishCorosSync } from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'
import { createCorosAdminClient } from '@roxcoach/bff/modules/coros/services/coros-connection.service'

type FinishDependencies = {
    createAdminClient: () => ReturnType<typeof createDBAdminClient>
    now: () => Date
    log: (props: LogProps) => Promise<void>
}

const DEFAULT_DEPENDENCIES: FinishDependencies = {
    createAdminClient: createDBAdminClient,
    now: () => new Date(),
    log: persistLog,
}

export const finishCorosSyncRun = Effect.fn('finishCorosSyncRun')(function* (
    payload: SyncTaskPayload,
    outcome: SyncOutcome<CorosSyncResult>,
    dependencies: FinishDependencies = DEFAULT_DEPENDENCIES
) {
    const supabase = yield* createCorosAdminClient(dependencies)
    const finishedAt = dependencies.now()
    yield* finishCorosSync(
        supabase,
        payload.userId,
        payload.startedAt,
        outcome,
        finishedAt.toISOString()
    )
    if (outcome.status !== 'succeeded') return

    const durationMs = finishedAt.getTime() - Date.parse(payload.startedAt)
    yield* Effect.tryPromise(() =>
        dependencies.log({
            level: 'info',
            prefix: 'corosSync',
            message: 'Sync succeeded',
            userId: payload.userId,
            metadata: { ...outcome.result, durationMs },
        })
    ).pipe(Effect.ignore)
})
