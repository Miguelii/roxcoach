import { Queue } from 'bullmq'
import { Context, Data, Effect, Layer } from 'effect'
import type { Redis } from 'ioredis'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { RedisConnection } from '@sync-engine/shared/redis'
import { releaseOrLog } from '@sync-engine/shared/release-or-log'
import { SYNC_JOB_NAME, SYNC_JOB_OPTIONS, SYNC_QUEUE_NAMES } from '@sync-engine/shared/sync-queue'

type SyncQueuesByProvider = Record<SyncProvider, Queue<SyncTaskPayload>>

export class QueueUnavailableError extends Data.TaggedError('QueueUnavailableError')<{
    cause: unknown
}> {}

const createSyncQueue = (provider: SyncProvider, connection: Redis) =>
    new Queue<SyncTaskPayload>(SYNC_QUEUE_NAMES[provider], {
        connection,
        defaultJobOptions: SYNC_JOB_OPTIONS,
    })

export const createSyncQueues = (connection: Redis): SyncQueuesByProvider => {
    return {
        lyfta: createSyncQueue('lyfta', connection),
        zepp: createSyncQueue('zepp', connection),
    }
}

export class SyncQueues extends Context.Service<
    SyncQueues,
    {
        readonly add: (
            provider: SyncProvider,
            payload: SyncTaskPayload,
            jobId: string
        ) => Effect.Effect<{ jobId: string }, QueueUnavailableError>
        readonly boardQueues: ReadonlyArray<Queue<SyncTaskPayload>>
    }
>()('sync-engine/SyncQueues') {}

const closeSyncQueues = (queues: SyncQueuesByProvider) =>
    Effect.forEach(
        Object.values(queues),
        (queue) => releaseOrLog(`the ${queue.name} queue`, () => queue.close()),
        { concurrency: 'unbounded', discard: true }
    )

export const SyncQueuesLive = Layer.effect(
    SyncQueues,
    Effect.gen(function* () {
        const connection = yield* RedisConnection
        const queues = yield* Effect.acquireRelease(
            Effect.sync(() => createSyncQueues(connection)),
            closeSyncQueues
        )
        return {
            add: (provider: SyncProvider, payload: SyncTaskPayload, jobId: string) =>
                Effect.tryPromise({
                    try: () => queues[provider].add(SYNC_JOB_NAME, payload, { jobId }),
                    catch: (cause) => new QueueUnavailableError({ cause }),
                }).pipe(Effect.map((job) => ({ jobId: job.id ?? jobId }))),
            boardQueues: Object.values(queues),
        }
    })
)
