export const SYNC_STATUSES = ['idle', 'running', 'succeeded', 'failed'] as const

export type SyncStatus = (typeof SYNC_STATUSES)[number]

export const SYNC_LEASE_STALE_MS = 20 * 60 * 1000

export const SYNC_TASK_MAX_DURATION_S = 900

export const SYNC_START_MESSAGE = 'Syncing your activities. They will be available shortly.'

export const SYNC_PROVIDERS = ['lyfta', 'zepp'] as const

export type SyncProvider = (typeof SYNC_PROVIDERS)[number]

export const SYNC_TRIGGER_TASK_IDS: Record<SyncProvider, string> = {
    lyfta: 'sync-lyfta-workouts',
    zepp: 'sync-zepp-activities',
}
