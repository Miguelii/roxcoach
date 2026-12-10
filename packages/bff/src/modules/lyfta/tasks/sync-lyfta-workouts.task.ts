import { task } from '@trigger.dev/sdk'
import { SYNC_TASK_MAX_DURATION_S } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { LYFTA_SYNC_TASK_ID } from '@roxcoach/bff/modules/lyfta/constants'
import { finishLyftaSyncRun } from '@roxcoach/bff/modules/lyfta/services/finish-lyfta-sync.service'
import { syncLyftaWorkouts } from '@roxcoach/bff/modules/lyfta/services/sync-lyfta-workouts.service'
import { isPermanentLyftaSyncError } from '@roxcoach/bff/modules/lyfta/utils/sync-errors.utils'
import { recordFailedSyncTask, runSyncTask } from '@roxcoach/bff/trigger/run-sync-task'

export const syncLyftaWorkoutsTask = task({
    id: LYFTA_SYNC_TASK_ID,
    maxDuration: SYNC_TASK_MAX_DURATION_S,
    run: (payload: SyncTaskPayload) =>
        runSyncTask(payload, {
            sync: ({ userId, startedAt }) => syncLyftaWorkouts(userId, startedAt),
            finish: (validPayload, outcome) => finishLyftaSyncRun(validPayload, outcome),
            isPermanent: isPermanentLyftaSyncError,
            prefix: 'lyftaSync',
        }),
    onFailure: ({ payload, error }) =>
        recordFailedSyncTask(payload, finishLyftaSyncRun, ErrorCode.LYFTA_SYNC_FAILED, {
            prefix: 'lyftaSync',
            error,
        }),
})
