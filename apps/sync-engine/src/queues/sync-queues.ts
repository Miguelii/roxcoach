import { Queue, type DefaultJobOptions } from 'bullmq'
import { Context, Effect, Layer } from 'effect'
import type { Redis } from 'ioredis'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { QueueUnavailableError } from '@sync-engine/errors'
import { RedisConnection } from '@sync-engine/redis/redis'

export type SyncQueue = {
    add: (
        name: string,
        data: SyncTaskPayload,
        options: { jobId: string }
    ) => Promise<{ id?: string }>
}

type SyncQueuesByProvider = Record<SyncProvider, Queue<SyncTaskPayload>>

const SEVEN_DAYS_S = 7 * 24 * 60 * 60

export const SYNC_JOB_NAME = 'sync'

export const SYNC_QUEUE_NAMES: Record<SyncProvider, string> = {
    lyfta: 'sync-lyfta',
    zepp: 'sync-zepp',
}

export const SYNC_JOB_OPTIONS = {
    attempts: 3,
    backoff: { type: 'sync' },
    removeOnComplete: { count: 1000 },
    removeOnFail: { age: SEVEN_DAYS_S },
} satisfies DefaultJobOptions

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
    Effect.promise(() => Promise.all(Object.values(queues).map((queue) => queue.close())))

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
