import { Worker } from 'bullmq'
import { Context, Effect, Layer } from 'effect'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskError } from '@roxcoach/bff/sync-jobs/run-sync-job'
import { LYFTA_SYNC_JOB } from '@sync-engine/worker/jobs/lyfta.job'
import {
    createSyncJobProcessor,
    handleFailedSyncJob,
    type SyncJobBinding,
} from '@sync-engine/worker/jobs/sync-job-binding'
import { ZEPP_SYNC_JOB } from '@sync-engine/worker/jobs/zepp.job'
import { releaseOrLog } from '@sync-engine/shared/release-or-log'
import { SYNC_QUEUE_NAMES, syncBackoffDelay } from '@sync-engine/shared/sync-queue'
import { RedisConnection } from '@sync-engine/shared/redis'

type SyncWorkerHandle = { close: () => Promise<void> }

const WORKER_CONCURRENCY = 5
const WORKER_DRAIN_DELAY_S = 10
const WORKER_MAX_STALLED_COUNT = 1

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
        const context = yield* Effect.context()
        const logError = (message: string) => {
            Effect.runForkWith(context)(Effect.logError(message))
        }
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
                worker.on('failed', (job, error) => {
                    handleFailedSyncJob(binding, job, error).catch((recordError: Error) => {
                        logError(
                            `Could not record the failed ${provider} sync job: ${recordError.message}`
                        )
                    })
                })
                worker.on('error', (error) => {
                    logError(`The ${provider} sync worker failed: ${error.message}`)
                })
                return worker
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
    factory: Layer.Layer<SyncWorkerFactory, never, RedisConnection>,
    redis: Layer.Layer<RedisConnection, E>
) => SyncWorkersLive.pipe(Layer.provide(factory), Layer.provide(redis))
