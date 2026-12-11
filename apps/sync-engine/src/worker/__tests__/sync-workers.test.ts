// @vitest-environment node
import { Effect, Exit, Layer, Logger, Scope } from 'effect'
import { Redis } from 'ioredis'
import { describe, expect, it } from 'vitest'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import { LYFTA_SYNC_JOB } from '@sync-engine/worker/jobs/lyfta.job'
import {
    composeSyncWorkers,
    SyncWorkerFactory,
    SyncWorkersLive,
} from '@sync-engine/worker/sync-workers'
import { ZEPP_SYNC_JOB } from '@sync-engine/worker/jobs/zepp.job'
import { RedisConnection } from '@sync-engine/shared/redis'

type WorkerEvent =
    | { kind: 'create'; provider: SyncProvider; binding: unknown }
    | { kind: 'close'; provider: SyncProvider }
    | { kind: 'closed'; provider: SyncProvider }
    | { kind: 'quit' }

const CLOSE_DELAY_MS = 10

const shutdownEvents = (events: WorkerEvent[]) => events.filter((event) => event.kind !== 'create')

const fakeSyncWorkerFactory = (events: WorkerEvent[], failingClose?: SyncProvider) =>
    Layer.effect(
        SyncWorkerFactory,
        Effect.gen(function* () {
            yield* RedisConnection
            return {
                create: (provider, binding) => {
                    events.push({ kind: 'create', provider, binding })
                    return {
                        close: async () => {
                            events.push({ kind: 'close', provider })
                            await new Promise((resolve) => {
                                setTimeout(resolve, CLOSE_DELAY_MS)
                            })
                            if (provider === failingClose) throw new Error('close failed')
                            events.push({ kind: 'closed', provider })
                        },
                    }
                },
            }
        })
    )

const fakeRedisConnection = (events: WorkerEvent[]) =>
    Layer.effect(
        RedisConnection,
        Effect.acquireRelease(
            Effect.sync(() => new Redis({ lazyConnect: true })),
            (connection) =>
                Effect.sync(() => {
                    events.push({ kind: 'quit' })
                    connection.disconnect()
                })
        )
    )

const recordingLogger = (messages: unknown[]) =>
    Logger.layer([
        Logger.make(({ message }) => {
            messages.push(message)
        }),
    ])

const buildWorkers = (layer: Layer.Layer<never>) =>
    Effect.gen(function* () {
        const scope = yield* Scope.make()
        yield* Layer.buildWithScope(layer, scope)
        return scope
    })

describe('SyncWorkersLive', () => {
    it('creates exactly one worker per provider with its binding', async () => {
        const events: WorkerEvent[] = []
        const layer = SyncWorkersLive.pipe(
            Layer.provide(fakeSyncWorkerFactory(events)),
            Layer.provide(fakeRedisConnection(events))
        )

        const scope = await Effect.runPromise(buildWorkers(layer))

        expect(events).toEqual([
            { kind: 'create', provider: 'lyfta', binding: LYFTA_SYNC_JOB },
            { kind: 'create', provider: 'zepp', binding: ZEPP_SYNC_JOB },
        ])

        await Effect.runPromise(Scope.close(scope, Exit.void))
    })
})

describe('composeSyncWorkers', () => {
    it('closes the workers concurrently, all of them before the Redis connection quits', async () => {
        const events: WorkerEvent[] = []
        const layer = composeSyncWorkers(fakeSyncWorkerFactory(events), fakeRedisConnection(events))

        const scope = await Effect.runPromise(buildWorkers(layer))
        await Effect.runPromise(Scope.close(scope, Exit.void))

        const shutdown = shutdownEvents(events)
        expect(shutdown).toHaveLength(5)
        expect(shutdown.slice(0, 2)).toEqual(
            expect.arrayContaining([
                { kind: 'close', provider: 'lyfta' },
                { kind: 'close', provider: 'zepp' },
            ])
        )
        expect(shutdown.slice(2, 4)).toEqual(
            expect.arrayContaining([
                { kind: 'closed', provider: 'lyfta' },
                { kind: 'closed', provider: 'zepp' },
            ])
        )
        expect(shutdown[4]).toEqual({ kind: 'quit' })
    })

    it('logs a worker that fails to close and still closes the rest and quits Redis', async () => {
        const events: WorkerEvent[] = []
        const messages: unknown[] = []
        const layer = composeSyncWorkers(
            fakeSyncWorkerFactory(events, 'zepp'),
            fakeRedisConnection(events)
        ).pipe(Layer.provide(recordingLogger(messages)))

        const scope = await Effect.runPromise(buildWorkers(layer))
        const exit = await Effect.runPromiseExit(Scope.close(scope, Exit.void))

        expect(Exit.isSuccess(exit)).toBe(true)
        expect(shutdownEvents(events).at(-1)).toEqual({ kind: 'quit' })
        expect(events).toContainEqual({ kind: 'closed', provider: 'lyfta' })
        expect(JSON.stringify(messages)).toContain('Could not close the zepp sync worker')
    })
})
