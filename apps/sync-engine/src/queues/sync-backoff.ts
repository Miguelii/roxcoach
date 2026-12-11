const SYNC_BACKOFF_BASE_MS = 1000
const SYNC_BACKOFF_MAX_MS = 10_000

export const syncBackoffDelay = (attemptsMade: number, random: () => number): number =>
    Math.min(SYNC_BACKOFF_MAX_MS, SYNC_BACKOFF_BASE_MS * 2 ** (attemptsMade - 1) * (1 + random()))
