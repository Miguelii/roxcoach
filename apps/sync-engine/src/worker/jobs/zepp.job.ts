import type { Effect } from 'effect'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { finishZeppSyncRun } from '@roxcoach/bff/modules/zepp/services/finish-zepp-sync.service'
import { syncZeppActivities } from '@roxcoach/bff/modules/zepp/services/sync-zepp-activities.service'
import { isPermanentZeppSyncError } from '@roxcoach/bff/modules/zepp/utils/sync-errors.utils'
import type { SyncJobBinding } from '@sync-engine/worker/jobs/sync-job-binding'

type ZeppSyncJobBinding = SyncJobBinding<
    Effect.Success<ReturnType<typeof syncZeppActivities>>,
    Effect.Error<ReturnType<typeof syncZeppActivities>>
>

export const ZEPP_SYNC_JOB: ZeppSyncJobBinding = {
    sync: ({ userId, startedAt }) => syncZeppActivities(userId, startedAt),
    finish: (payload, outcome) => finishZeppSyncRun(payload, outcome),
    isPermanent: isPermanentZeppSyncError,
    failedErrorCode: ErrorCode.ZEPP_SYNC_FAILED,
    prefix: 'zeppSync',
}
