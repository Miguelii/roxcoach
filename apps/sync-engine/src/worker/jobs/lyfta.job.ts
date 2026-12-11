import type { Effect } from 'effect'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { finishLyftaSyncRun } from '@roxcoach/bff/modules/lyfta/services/finish-lyfta-sync.service'
import { syncLyftaWorkouts } from '@roxcoach/bff/modules/lyfta/services/sync-lyfta-workouts.service'
import { isPermanentLyftaSyncError } from '@roxcoach/bff/modules/lyfta/utils/sync-errors.utils'
import type { SyncJobBinding } from '@sync-engine/worker/jobs/sync-job-binding'

type LyftaSyncJobBinding = SyncJobBinding<
    Effect.Success<ReturnType<typeof syncLyftaWorkouts>>,
    Effect.Error<ReturnType<typeof syncLyftaWorkouts>>
>

export const LYFTA_SYNC_JOB: LyftaSyncJobBinding = {
    sync: ({ userId, startedAt }) => syncLyftaWorkouts(userId, startedAt),
    finish: (payload, outcome) => finishLyftaSyncRun(payload, outcome),
    isPermanent: isPermanentLyftaSyncError,
    failedErrorCode: ErrorCode.LYFTA_SYNC_FAILED,
    prefix: 'lyftaSync',
}
