// @vitest-environment node
import { Redis } from 'ioredis'
import { afterAll, describe, expect, it } from 'vitest'
import {
    createSyncQueues,
    SYNC_JOB_OPTIONS,
    SYNC_QUEUE_NAMES,
} from '@sync-engine/queues/sync-queues'

describe('createSyncQueues', () => {
    const connection = new Redis({ lazyConnect: true, maxRetriesPerRequest: null })
    const queues = createSyncQueues(connection)

    afterAll(async () => {
        await Promise.all(Object.values(queues).map((queue) => queue.close()))
        connection.disconnect()
    })

    it('creates one queue per provider with its own name', () => {
        expect(queues.lyfta.name).toBe(SYNC_QUEUE_NAMES.lyfta)
        expect(queues.zepp.name).toBe(SYNC_QUEUE_NAMES.zepp)
        expect(SYNC_QUEUE_NAMES).toEqual({ lyfta: 'sync-lyfta', zepp: 'sync-zepp' })
    })

    it('retries 3 times with the sync backoff and bounded retention', () => {
        expect(queues.zepp.defaultJobOptions).toMatchObject(SYNC_JOB_OPTIONS)
        expect(SYNC_JOB_OPTIONS).toEqual({
            attempts: 3,
            backoff: { type: 'sync' },
            removeOnComplete: { count: 1000 },
            removeOnFail: { age: 7 * 24 * 60 * 60 },
        })
    })
})
