import { AbortTaskRunError, task } from '@trigger.dev/sdk'
import {
    SYNC_TASK_MAX_DURATION_S,
    SYNC_TRIGGER_TASK_IDS,
} from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { recordFailedTriggerSyncJob, runTriggerSyncJob } from '@roxcoach/bff/lib/trigger-sync-job'
import { finishLyftaSyncRun } from '@roxcoach/bff/modules/lyfta/services/finish-lyfta-sync.service'
import { syncLyftaWorkouts } from '@roxcoach/bff/modules/lyfta/services/sync-lyfta-workouts.service'
import { isPermanentLyftaSyncError } from '@roxcoach/bff/modules/lyfta/utils/sync-errors.utils'

const syncJob = {
    sync: ({ userId, startedAt }: { userId: string; startedAt: string }) =>
        syncLyftaWorkouts(userId, startedAt),
    finish: finishLyftaSyncRun,
    isPermanent: isPermanentLyftaSyncError,
    failedErrorCode: ErrorCode.LYFTA_SYNC_FAILED,
    prefix: 'lyftaSync',
} as const

export const syncLyftaWorkoutsTask = task({
    id: SYNC_TRIGGER_TASK_IDS.lyfta,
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
