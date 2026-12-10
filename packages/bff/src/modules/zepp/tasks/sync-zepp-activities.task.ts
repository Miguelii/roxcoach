import { task } from '@trigger.dev/sdk'
import { SYNC_TASK_MAX_DURATION_S } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { ZEPP_SYNC_TASK_ID } from '@roxcoach/bff/modules/zepp/constants'
import { finishZeppSyncRun } from '@roxcoach/bff/modules/zepp/services/finish-zepp-sync.service'
import { syncZeppActivities } from '@roxcoach/bff/modules/zepp/services/sync-zepp-activities.service'
import { isPermanentZeppSyncError } from '@roxcoach/bff/modules/zepp/utils/sync-errors.utils'
import { recordFailedSyncTask, runSyncTask } from '@roxcoach/bff/trigger/run-sync-task'

export const syncZeppActivitiesTask = task({
    id: ZEPP_SYNC_TASK_ID,
    maxDuration: SYNC_TASK_MAX_DURATION_S,
    run: (payload: SyncTaskPayload) =>
        runSyncTask(payload, {
            sync: ({ userId, startedAt }) => syncZeppActivities(userId, startedAt),
            finish: (validPayload, outcome) => finishZeppSyncRun(validPayload, outcome),
            isPermanent: isPermanentZeppSyncError,
            prefix: 'zeppSync',
        }),
    onFailure: ({ payload, error }) =>
        recordFailedSyncTask(payload, finishZeppSyncRun, ErrorCode.ZEPP_SYNC_FAILED, {
            prefix: 'zeppSync',
            error,
        }),
})
