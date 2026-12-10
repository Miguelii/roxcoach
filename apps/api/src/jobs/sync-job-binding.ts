import { UnrecoverableError } from 'bullmq'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import {
    PermanentSyncJobError,
    recordFailedSyncJob,
    runSyncJob,
    type SyncJobDependencies,
    type SyncTaskError,
} from '@roxcoach/bff/sync-jobs/run-sync-job'

export type SyncJobBinding<A, E extends SyncTaskError> = Omit<
    SyncJobDependencies<A, E>,
    'log' | 'maxDurationMs'
>

type SyncJobLog = (props: LogProps) => Promise<void>

type ProcessorOptions = { log?: SyncJobLog; maxDurationMs?: number }

type SyncJob = { data: unknown }

type FailedSyncJob = { data: unknown; attemptsMade: number; opts: { attempts?: number } }

export class LoggedSyncJobError extends UnrecoverableError {
    override readonly name = 'LoggedSyncJobError'
}

const willRunAgain = (job: FailedSyncJob, error: Error): boolean =>
    !(error instanceof UnrecoverableError) && job.attemptsMade < (job.opts.attempts ?? 1)

export const createSyncJobProcessor =
    <A, E extends SyncTaskError>(binding: SyncJobBinding<A, E>, options: ProcessorOptions = {}) =>
    async (job: SyncJob): Promise<A> => {
        try {
            return await runSyncJob(job.data, { ...binding, ...options })
        } catch (error) {
            if (error instanceof PermanentSyncJobError) throw new LoggedSyncJobError(error.message)
            throw error
        }
    }

export async function handleFailedSyncJob<A, E extends SyncTaskError>(
    binding: SyncJobBinding<A, E>,
    job: FailedSyncJob | undefined,
    error: Error,
    { log }: { log?: SyncJobLog } = {}
): Promise<void> {
    if (!job || willRunAgain(job, error)) return

    await recordFailedSyncJob(job.data, binding.finish, binding.failedErrorCode, {
        prefix: binding.prefix,
        log,
        alreadyLogged: error instanceof LoggedSyncJobError,
    })
}
