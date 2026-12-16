import { AbortTaskRunError, task } from '@trigger.dev/sdk'
import { SYNC_TASK_MAX_DURATION_S } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { recordFailedTriggerSyncJob, runTriggerSyncJob } from '@roxcoach/bff/lib/trigger-sync-job'
import { COROS_SYNC_MAX_ATTEMPTS, COROS_SYNC_TASK_ID } from '@roxcoach/bff/modules/coros/constants'
import { finishCorosSyncRun } from '@roxcoach/bff/modules/coros/services/finish-coros-sync.service'
import { syncCorosActivities } from '@roxcoach/bff/modules/coros/services/sync-coros-activities.service'
import { isPermanentCorosSyncError } from '@roxcoach/bff/modules/coros/utils/sync-errors.utils'

const syncJob = {
    sync: ({ userId, startedAt }: SyncTaskPayload) => syncCorosActivities(userId, startedAt),
    finish: finishCorosSyncRun,
    isPermanent: isPermanentCorosSyncError,
    failedErrorCode: ErrorCode.COROS_SYNC_FAILED,
    prefix: 'corosSync',
} as const

export const syncCorosActivitiesTask = task({
    id: COROS_SYNC_TASK_ID,
    maxDuration: SYNC_TASK_MAX_DURATION_S,
    retry: { maxAttempts: COROS_SYNC_MAX_ATTEMPTS },
    run: (payload: SyncTaskPayload) => runTriggerSyncJob(payload, syncJob),
    onFailure: ({ payload, error }) =>
        recordFailedTriggerSyncJob(
            payload,
            syncJob.finish,
            syncJob.failedErrorCode,
            syncJob.prefix,
            error instanceof AbortTaskRunError
        ),
})
