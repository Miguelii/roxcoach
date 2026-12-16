import { Cause, Effect, Exit, Option } from 'effect'
import { SYNC_TASK_MAX_DURATION_S } from '@roxcoach/bff/core/constants/sync.constants'
import {
    type SyncOutcome,
    type SyncTaskPayload,
    syncTaskPayloadSchema,
} from '@roxcoach/bff/core/helpers/sync-state.helper'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import { persistLog } from '@roxcoach/bff/lib/server-logger'

export type SyncTaskError = { _tag: string; error_hash: string }

export type SyncLogPrefix = 'lyftaSync' | 'zeppSync' | 'corosSync'

type SyncLogging = {
    prefix: SyncLogPrefix
    log?: (props: LogProps) => Promise<void>
}

export type SyncJobDependencies<A, E extends SyncTaskError> = SyncLogging & {
    sync: (payload: SyncTaskPayload) => Effect.Effect<A, E>
    finish: (
        payload: SyncTaskPayload,
        outcome: SyncOutcome<A>
    ) => Effect.Effect<void, SyncTaskError>
    isPermanent: (error: E) => boolean
    failedErrorCode: string
    maxDurationMs?: number
}

const DEFAULT_SYNC_JOB_MAX_DURATION_MS = SYNC_TASK_MAX_DURATION_S * 1000

export class PermanentSyncJobError extends Error {
    override readonly name = 'PermanentSyncJobError'
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parsed by syncTaskPayloadSchema right below
const parseSyncJobPayload = (rawPayload: unknown): SyncTaskPayload => {
    const parsed = syncTaskPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) throw new PermanentSyncJobError('Invalid sync job payload')
    return parsed.data
}

const recordOutcome = async <A>(
    finish: SyncJobDependencies<A, SyncTaskError>['finish'],
    payload: SyncTaskPayload,
    outcome: SyncOutcome<A>
): Promise<boolean> => Exit.isSuccess(await Effect.runPromiseExit(finish(payload, outcome)))

const logQuietly = async (log: NonNullable<SyncLogging['log']>, props: LogProps): Promise<void> => {
    try {
        await log(props)
    } catch {
        // persistLog already reports its own failures; nothing else to do
    }
}

// Thrown messages carry only the error tag and code: the `cause` may hold upstream responses or
// secrets and the queue stores the message of every failed attempt.
export async function runSyncJob<A, E extends SyncTaskError>(
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- parsed by parseSyncJobPayload
    rawPayload: unknown,
    dependencies: SyncJobDependencies<A, E>
): Promise<A> {
    const payload = parseSyncJobPayload(rawPayload)
    const maxDurationMs = dependencies.maxDurationMs ?? DEFAULT_SYNC_JOB_MAX_DURATION_MS
    const exit = await Effect.runPromiseExit(
        dependencies.sync(payload).pipe(Effect.timeoutOption(maxDurationMs))
    )
    const log = dependencies.log ?? persistLog

    if (Exit.isSuccess(exit)) {
        if (Option.isNone(exit.value)) {
            await logQuietly(log, {
                level: 'error',
                prefix: dependencies.prefix,
                message: 'Sync timed out',
                metadata: { errorCode: dependencies.failedErrorCode, maxDurationMs },
                userId: payload.userId,
            })
            await recordOutcome(dependencies.finish, payload, {
                status: 'failed',
                errorCode: dependencies.failedErrorCode,
            })
            throw new PermanentSyncJobError('SyncTimeout')
        }
        const result = exit.value.value
        const recorded = await recordOutcome(dependencies.finish, payload, {
            status: 'succeeded',
            result,
        })
        if (!recorded) throw new Error('Could not record the sync outcome')
        return result
    }

    const failure = Cause.findErrorOption(exit.cause)
    if (Option.isNone(failure)) throw Cause.squash(exit.cause)

    const error = failure.value
    const permanent = dependencies.isPermanent(error)
    await logQuietly(log, {
        level: permanent ? 'error' : 'warn',
        prefix: dependencies.prefix,
        message: permanent ? 'Sync failed' : 'Sync attempt failed, retrying',
        error,
        userId: payload.userId,
    })
    if (permanent) {
        // A failed write here is retried by recordFailedSyncJob once the job fails for good.
        await recordOutcome(dependencies.finish, payload, {
            status: 'failed',
            errorCode: error.error_hash,
        })
        throw new PermanentSyncJobError(error._tag)
    }

    throw new Error(`${error._tag} ${error.error_hash}`)
}

// Records the failure of a job that failed for good when the payload is valid. A failed write
// throws only its tag and code, for the same reason as runSyncJob.
export async function recordFailedSyncJob<A>(
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- parsed by syncTaskPayloadSchema right below
    rawPayload: unknown,
    finish: (
        payload: SyncTaskPayload,
        outcome: SyncOutcome<A>
    ) => Effect.Effect<void, SyncTaskError>,
    errorCode: string,
    { prefix, log = persistLog, alreadyLogged }: SyncLogging & { alreadyLogged: boolean }
): Promise<void> {
    const parsed = syncTaskPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) return

    if (!alreadyLogged) {
        await logQuietly(log, {
            level: 'error',
            prefix,
            message: 'Sync failed after all attempts',
            metadata: { errorCode },
            userId: parsed.data.userId,
        })
    }

    const exit = await Effect.runPromiseExit(finish(parsed.data, { status: 'failed', errorCode }))
    if (Exit.isSuccess(exit)) return

    const failure = Cause.findErrorOption(exit.cause)
    if (Option.isNone(failure)) throw new Error('Could not record the sync failure')
    throw new Error(`${failure.value._tag} ${failure.value.error_hash}`)
}
