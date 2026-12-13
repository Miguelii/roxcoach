import { Queue, Worker } from 'bullmq'
import { Context, Effect, Layer } from 'effect'
import { SYNC_PROVIDERS, type SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskError } from '@roxcoach/bff/sync-jobs/run-sync-job'
import { LYFTA_SYNC_JOB } from '@sync-engine/worker/jobs/lyfta.job'
import {
    createSyncJobProcessor,
    handleFailedSyncJob,
    type SyncJobBinding,
} from '@sync-engine/worker/jobs/sync-job-binding'
import { ZEPP_SYNC_JOB } from '@sync-engine/worker/jobs/zepp.job'
import { FlyMachines } from '@sync-engine/shared/fly-machines'
import { releaseOrLog } from '@sync-engine/shared/release-or-log'
import { SYNC_QUEUE_NAMES, syncBackoffDelay } from '@sync-engine/shared/sync-queue'
import { RedisConnection } from '@sync-engine/shared/redis'
import { WorkerMachineLock, withWorkerMachineLock } from '@sync-engine/shared/worker-machine-lock'

export type SyncWorkerHandle = {
    close: () => Promise<void>
    hasPendingJobs: () => Promise<boolean>
}

const WORKER_CONCURRENCY = 5
const WORKER_DRAIN_DELAY_S = 10
const WORKER_MAX_STALLED_COUNT = 1

export const startWorkerIdleShutdown = (
    workers: ReadonlyArray<Pick<SyncWorkerHandle, 'hasPendingJobs'>>,
    flyMachines: FlyMachines['Service'],
    workerMachineLock: WorkerMachineLock['Service'],
    context: Context.Context<never>
) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let generation = 0

    const schedule = () => {
        generation += 1
        const scheduledGeneration = generation
        if (timer) clearTimeout(timer)
        timer = setTimeout(() => {
            timer = undefined
            const check = withWorkerMachineLock(
                workerMachineLock,
                Effect.gen(function* () {
                    const hasPendingJobs = yield* Effect.tryPromise(() =>
                        Promise.all(workers.map((worker) => worker.hasPendingJobs()))
                    )
                    if (scheduledGeneration !== generation) return
                    if (hasPendingJobs.some(Boolean)) {
                        yield* Effect.sync(schedule)
                        return
                    }
                    yield* flyMachines.stopWorker
                })
            ).pipe(
                Effect.tapError((cause) =>
                    Effect.logError('Could not prepare to stop the idle sync worker machine', {
                        cause,
                    })
                ),
                Effect.catch(() =>
                    Effect.gen(function* () {
                        if (scheduledGeneration === generation) {
                            yield* Effect.sync(schedule)
                        }
                    })
                )
            )
            Effect.runForkWith(context)(check)
        }, flyMachines.idleTimeoutMs)
        timer.unref()
    }

    schedule()
    return () => {
        generation += 1
        if (timer) clearTimeout(timer)
    }
}

export class SyncWorkerFactory extends Context.Service<
    SyncWorkerFactory,
    {
        readonly create: <A, E extends SyncTaskError>(
            provider: SyncProvider,
            binding: SyncJobBinding<A, E>
        ) => SyncWorkerHandle
    }
>()('sync-engine/SyncWorkerFactory') {}

export const SyncWorkerFactoryLive = Layer.effect(
    SyncWorkerFactory,
    Effect.gen(function* () {
        const connection = yield* RedisConnection
        const flyMachines = yield* FlyMachines
        const workerMachineLock = yield* WorkerMachineLock
        const context = yield* Effect.context()
        const logError = (message: string) => {
            Effect.runForkWith(context)(Effect.logError(message))
        }
        const workers: SyncWorkerHandle[] = []
        let closeIdleShutdown: (() => void) | undefined
        return {
            create: (provider, binding) => {
                const worker = new Worker(
                    SYNC_QUEUE_NAMES[provider],
                    createSyncJobProcessor(binding),
                    {
                        connection,
                        concurrency: WORKER_CONCURRENCY,
                        drainDelay: WORKER_DRAIN_DELAY_S,
                        maxStalledCount: WORKER_MAX_STALLED_COUNT,
                        settings: {
                            backoffStrategy: (attemptsMade) =>
                                syncBackoffDelay(attemptsMade, Math.random),
                        },
                    }
                )
                const queue = new Queue(SYNC_QUEUE_NAMES[provider], { connection })
                const handle: SyncWorkerHandle = {
                    close: async () => {
                        closeIdleShutdown?.()
                        await Promise.all([worker.close(), queue.close()])
                    },
                    hasPendingJobs: async () => {
                        const counts = await queue.getJobCounts(
                            'waiting',
                            'active',
                            'delayed',
                            'waiting-children',
                            'prioritized'
                        )
                        return Object.values(counts).some((count) => count > 0)
                    },
                }
                workers.push(handle)
                if (flyMachines.enabled && workers.length === SYNC_PROVIDERS.length) {
                    closeIdleShutdown = startWorkerIdleShutdown(
                        workers,
                        flyMachines,
                        workerMachineLock,
                        context
                    )
                }
                worker.on('failed', (job, error) => {
                    handleFailedSyncJob(binding, job, error).catch((recordError: Error) => {
                        logError(
                            `Could not record the failed ${provider} sync job: ${recordError.message}`
                        )
                    })
                })
                worker.on('completed', () => {
                    if (flyMachines.enabled && workers.length === SYNC_PROVIDERS.length) {
                        closeIdleShutdown?.()
                        closeIdleShutdown = startWorkerIdleShutdown(
                            workers,
                            flyMachines,
                            workerMachineLock,
                            context
                        )
                    }
                })
                worker.on('active', () => {
                    if (flyMachines.enabled) closeIdleShutdown?.()
                })
                worker.on('failed', () => {
                    if (flyMachines.enabled && workers.length === SYNC_PROVIDERS.length) {
                        closeIdleShutdown?.()
                        closeIdleShutdown = startWorkerIdleShutdown(
                            workers,
                            flyMachines,
                            workerMachineLock,
                            context
                        )
                    }
                })
                worker.on('error', (error) => {
                    logError(`The ${provider} sync worker failed: ${error.message}`)
                })
                return handle
            },
        }
    })
)

const acquireSyncWorker = Effect.fnUntraced(function* <A, E extends SyncTaskError>(
    provider: SyncProvider,
    binding: SyncJobBinding<A, E>
) {
    const factory = yield* SyncWorkerFactory
    yield* Effect.acquireRelease(
        Effect.sync(() => factory.create(provider, binding)),
        (worker) => releaseOrLog(`the ${provider} sync worker`, () => worker.close())
    )
})

export const SyncWorkersLive = Layer.mergeAll(
    Layer.effectDiscard(acquireSyncWorker('lyfta', LYFTA_SYNC_JOB)),
    Layer.effectDiscard(acquireSyncWorker('zepp', ZEPP_SYNC_JOB))
)

export const composeSyncWorkers = <E>(
    factory: Layer.Layer<
        SyncWorkerFactory,
        never,
        RedisConnection | FlyMachines | WorkerMachineLock
    >,
    redis: Layer.Layer<RedisConnection, E>,
    flyMachines: Layer.Layer<FlyMachines>,
    workerMachineLock: Layer.Layer<WorkerMachineLock, never, RedisConnection>
) =>
    SyncWorkersLive.pipe(
        Layer.provide(factory),
        Layer.provide(
            Layer.mergeAll(redis, flyMachines, workerMachineLock.pipe(Layer.provide(redis)))
        )
    )
