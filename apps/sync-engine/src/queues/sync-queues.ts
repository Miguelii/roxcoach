import { Queue, type DefaultJobOptions } from 'bullmq'
import type { Redis } from 'ioredis'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'

export type SyncQueue = {
    add: (
        name: string,
        data: SyncTaskPayload,
        options: { jobId: string }
    ) => Promise<{ id?: string }>
}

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

export const createSyncQueues = (
    connection: Redis
): Record<SyncProvider, Queue<SyncTaskPayload>> => {
    return {
        lyfta: createSyncQueue('lyfta', connection),
        zepp: createSyncQueue('zepp', connection),
    }
}
