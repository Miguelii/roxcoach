import { AbortTaskRunError } from '@trigger.dev/sdk'
import {
    PermanentSyncJobError,
    recordFailedSyncJob,
    runSyncJob,
    type SyncJobDependencies,
    type SyncLogPrefix,
    type SyncTaskError,
} from '@roxcoach/bff/sync-jobs/run-sync-job'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'

export async function runTriggerSyncJob<A, E extends SyncTaskError>(
    payload: SyncTaskPayload,
    dependencies: SyncJobDependencies<A, E>
): Promise<A> {
    try {
        return await runSyncJob(payload, dependencies)
    } catch (error) {
        if (error instanceof PermanentSyncJobError) {
            throw new AbortTaskRunError(error.message)
        }
        throw error
    }
}

export const recordFailedTriggerSyncJob = <A>(
    payload: SyncTaskPayload,
    finish: SyncJobDependencies<A, SyncTaskError>['finish'],
    errorCode: string,
    prefix: SyncLogPrefix,
    alreadyLogged: boolean
) =>
    recordFailedSyncJob(payload, finish, errorCode, {
        prefix,
        alreadyLogged,
    })
