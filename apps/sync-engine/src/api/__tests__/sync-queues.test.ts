// @vitest-environment node
import { Context, Effect, Exit, Layer, Scope } from 'effect'
import { Redis } from 'ioredis'
import { afterAll, describe, expect, it } from 'vitest'
import { RedisConnection } from '@sync-engine/shared/redis'
import { FlyMachines } from '@sync-engine/shared/fly-machines'
import { WorkerMachineLock } from '@sync-engine/shared/worker-machine-lock'
import { createSyncQueues, SyncQueues, SyncQueuesLive } from '@sync-engine/api/sync-queues'
import { SYNC_JOB_OPTIONS, SYNC_QUEUE_NAMES } from '@sync-engine/shared/sync-queue'

const createLazyConnection = () => new Redis({ lazyConnect: true, maxRetriesPerRequest: null })

describe('createSyncQueues', () => {
    const connection = createLazyConnection()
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

    it('configures one attempt with the sync backoff and bounded retention', () => {
        expect(queues.zepp.defaultJobOptions).toMatchObject(SYNC_JOB_OPTIONS)
        expect(SYNC_JOB_OPTIONS).toEqual({
            attempts: 1,
            backoff: { type: 'sync' },
            removeOnComplete: { count: 1000 },
            removeOnFail: { age: 7 * 24 * 60 * 60 },
        })
    })
})

describe('SyncQueuesLive', () => {
    const connection = createLazyConnection()
    const flyMachines = Layer.succeed(FlyMachines, {
        enabled: false,
        idleTimeoutMs: 120_000,
        startWorker: Effect.void,
        stopWorker: Effect.void,
    })
    const workerMachineLock = Layer.succeed(WorkerMachineLock, {
        acquire: Effect.succeed('worker-lock'),
        release: () => Effect.void,
    })
    const layer = SyncQueuesLive.pipe(
        Layer.provide(
            Layer.mergeAll(
                Layer.succeed(RedisConnection, connection),
                flyMachines,
                workerMachineLock
            )
        )
    )

    afterAll(() => {
        connection.disconnect()
    })

    const buildSyncQueues = Effect.gen(function* () {
        const scope = yield* Scope.make()
        const context = yield* Layer.buildWithScope(layer, scope)
        return { scope, syncQueues: Context.get(context, SyncQueues) }
    })

    it('builds one queue per provider with the sync job options and closes them with the scope', async () => {
        const { scope, syncQueues } = await Effect.runPromise(buildSyncQueues)

        expect(syncQueues.boardQueues.map((queue) => queue.name)).toEqual([
            'sync-lyfta',
            'sync-zepp',
        ])
        for (const queue of syncQueues.boardQueues) {
            expect(queue.defaultJobOptions).toMatchObject(SYNC_JOB_OPTIONS)
            expect(queue.closing).toBeUndefined()
        }

        await Effect.runPromise(Scope.close(scope, Exit.void))

        for (const queue of syncQueues.boardQueues) {
            expect(queue.closing).toBeInstanceOf(Promise)
        }
    })
})
