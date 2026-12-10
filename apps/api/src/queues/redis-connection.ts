import { Redis } from 'ioredis'

export const createRedisConnection = (url: string, { failFast }: { failFast: boolean }): Redis =>
    new Redis(url, {
        maxRetriesPerRequest: null,
        // Failing fast while Redis is down makes an enqueue answer 503 instead of waiting.
        enableOfflineQueue: !failFast,
    })
