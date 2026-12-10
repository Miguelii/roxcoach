import { Worker } from 'bullmq'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskError } from '@roxcoach/bff/sync-jobs/run-sync-job'
import { ApiEnv } from '@sync-engine/env'
import { LYFTA_SYNC_JOB } from '@sync-engine/jobs/lyfta.job'
import {
    createSyncJobProcessor,
    handleFailedSyncJob,
    type SyncJobBinding,
} from '@sync-engine/jobs/sync-job-binding'
import { ZEPP_SYNC_JOB } from '@sync-engine/jobs/zepp.job'
import { createRedisConnection } from '@sync-engine/queues/redis-connection'
import { syncBackoffDelay } from '@sync-engine/queues/sync-backoff'
import { SYNC_QUEUE_NAMES } from '@sync-engine/queues/sync-queues'

const WORKER_CONCURRENCY = 5
const WORKER_MAX_STALLED_COUNT = 1

const connection = createRedisConnection(ApiEnv.REDIS_URL, { failFast: false })

const createSyncWorker = <A, E extends SyncTaskError>(
    provider: SyncProvider,
    binding: SyncJobBinding<A, E>
) => {
    const worker = new Worker(SYNC_QUEUE_NAMES[provider], createSyncJobProcessor(binding), {
        connection,
        concurrency: WORKER_CONCURRENCY,
        maxStalledCount: WORKER_MAX_STALLED_COUNT,
        settings: {
            backoffStrategy: (attemptsMade) => syncBackoffDelay(attemptsMade, Math.random),
        },
    })
    worker.on('failed', (job, error) => {
        handleFailedSyncJob(binding, job, error).catch((recordError: Error) => {
            console.error(
                `Could not record the failed ${provider} sync job: ${recordError.message}`
            )
        })
    })
    worker.on('error', (error) => {
        console.error(`The ${provider} sync worker failed: ${error.message}`)
    })
    return worker
}

const workers = [createSyncWorker('lyfta', LYFTA_SYNC_JOB), createSyncWorker('zepp', ZEPP_SYNC_JOB)]

let shuttingDown = false

const shutDown = async () => {
    if (shuttingDown) return
    shuttingDown = true
    try {
        await Promise.all(workers.map((worker) => worker.close()))
        await connection.quit()
    } catch (error) {
        console.error('Worker shutdown failed', error)
        process.exitCode = 1
    }
}

process.on('SIGTERM', shutDown)
process.on('SIGINT', shutDown)
