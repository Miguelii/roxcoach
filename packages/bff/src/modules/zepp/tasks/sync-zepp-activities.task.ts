import { AbortTaskRunError, task } from '@trigger.dev/sdk'
import {
    SYNC_TASK_MAX_DURATION_S,
    SYNC_TRIGGER_TASK_IDS,
} from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { recordFailedTriggerSyncJob, runTriggerSyncJob } from '@roxcoach/bff/lib/trigger-sync-job'
import { finishZeppSyncRun } from '@roxcoach/bff/modules/zepp/services/finish-zepp-sync.service'
import { syncZeppActivities } from '@roxcoach/bff/modules/zepp/services/sync-zepp-activities.service'
import { isPermanentZeppSyncError } from '@roxcoach/bff/modules/zepp/utils/sync-errors.utils'

const syncJob = {
    sync: ({ userId, startedAt }: { userId: string; startedAt: string }) =>
        syncZeppActivities(userId, startedAt),
    finish: finishZeppSyncRun,
    isPermanent: isPermanentZeppSyncError,
    failedErrorCode: ErrorCode.ZEPP_SYNC_FAILED,
    prefix: 'zeppSync',
} as const

export const syncZeppActivitiesTask = task({
    id: SYNC_TRIGGER_TASK_IDS.zepp,
    maxDuration: SYNC_TASK_MAX_DURATION_S,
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
