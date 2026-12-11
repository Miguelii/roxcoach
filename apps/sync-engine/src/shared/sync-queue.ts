import type { DefaultJobOptions } from 'bullmq'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'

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

const SYNC_BACKOFF_BASE_MS = 1000
const SYNC_BACKOFF_MAX_MS = 10_000

export const syncBackoffDelay = (attemptsMade: number, random: () => number): number =>
    Math.min(SYNC_BACKOFF_MAX_MS, SYNC_BACKOFF_BASE_MS * 2 ** (attemptsMade - 1) * (1 + random()))
