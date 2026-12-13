// @vitest-environment node
import { Context, Effect, Exit, Layer, Logger, Scope } from 'effect'
import { Redis } from 'ioredis'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import { LYFTA_SYNC_JOB } from '@sync-engine/worker/jobs/lyfta.job'
import {
    composeSyncWorkers,
    SyncWorkerFactory,
    SyncWorkersLive,
    startWorkerIdleShutdown,
} from '@sync-engine/worker/sync-workers'
import { ZEPP_SYNC_JOB } from '@sync-engine/worker/jobs/zepp.job'
import { FlyMachines } from '@sync-engine/shared/fly-machines'
import { RedisConnection } from '@sync-engine/shared/redis'
import { WorkerMachineLock } from '@sync-engine/shared/worker-machine-lock'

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
                        hasPendingJobs: async () => false,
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

const fakeFlyMachines = Layer.succeed(FlyMachines, {
    enabled: false,
    idleTimeoutMs: 120_000,
    startWorker: Effect.void,
    stopWorker: Effect.void,
})

const fakeWorkerMachineLockService = {
    acquire: Effect.succeed('worker-lock'),
    release: () => Effect.void,
}

const fakeWorkerMachineLock = Layer.succeed(WorkerMachineLock, fakeWorkerMachineLockService)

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

describe('startWorkerIdleShutdown', () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it('keeps waiting while queues have jobs and stops after they drain', async () => {
        vi.useFakeTimers()
        const events: string[] = []
        const hasPendingJobs = vi
            .fn()
            .mockImplementationOnce(async () => {
                events.push('inspect')
                return true
            })
            .mockImplementation(async () => {
                events.push('inspect')
                return false
            })
        const shutdownLock = {
            acquire: Effect.sync(() => {
                events.push('acquire')
                return 'worker-lock'
            }),
            release: () =>
                Effect.sync(() => {
                    events.push('release')
                }),
        }
        const shutdown = startWorkerIdleShutdown(
            [{ hasPendingJobs }],
            {
                enabled: true,
                idleTimeoutMs: 1000,
                startWorker: Effect.void,
                stopWorker: Effect.sync(() => {
                    events.push('stop')
                }),
            },
            shutdownLock,
            Context.empty()
        )

        await vi.advanceTimersByTimeAsync(1000)
        expect(events).toEqual(['acquire', 'inspect', 'release'])

        await vi.advanceTimersByTimeAsync(1000)
        await vi.waitFor(() =>
            expect(events).toEqual([
                'acquire',
                'inspect',
                'release',
                'acquire',
                'inspect',
                'stop',
                'release',
            ])
        )

        shutdown()
    })
})

describe('SyncWorkersLive', () => {
    it('creates exactly one worker per provider with its binding', async () => {
        const events: WorkerEvent[] = []
        const layer = SyncWorkersLive.pipe(
            Layer.provide(fakeSyncWorkerFactory(events)),
            Layer.provide(
                Layer.mergeAll(fakeRedisConnection(events), fakeFlyMachines, fakeWorkerMachineLock)
            )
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
        const layer = composeSyncWorkers(
            fakeSyncWorkerFactory(events),
            fakeRedisConnection(events),
            fakeFlyMachines,
            fakeWorkerMachineLock
        )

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
            fakeRedisConnection(events),
            fakeFlyMachines,
            fakeWorkerMachineLock
        ).pipe(Layer.provide(recordingLogger(messages)))

        const scope = await Effect.runPromise(buildWorkers(layer))
        const exit = await Effect.runPromiseExit(Scope.close(scope, Exit.void))

        expect(Exit.isSuccess(exit)).toBe(true)
        expect(shutdownEvents(events).at(-1)).toEqual({ kind: 'quit' })
        expect(events).toContainEqual({ kind: 'closed', provider: 'lyfta' })
        expect(JSON.stringify(messages)).toContain('Could not close the zepp sync worker')
    })
})
