import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import { firstAverageFrom } from '@roxcoach/bff/core/utils/progress-range.utils'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError, type ProfileQueryError } from '@roxcoach/bff/lib/errors'
import { getProfile } from '@roxcoach/bff/modules/athlete/services/get-profile.service'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'
import { buildSportProgress } from '@roxcoach/bff/modules/training/helpers/build-sport-progress.helper'
import {
    selectFirstActivityDate,
    selectRidesInRange,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@roxcoach/bff/modules/training/types'

type RideProgressDeps = {
    createClient: () => Effect.Effect<TrainingClient, CreateSbClientError>
    getProfile: (user: User) => Effect.Effect<ProfileDTO, ProfileQueryError | CreateSbClientError>
    now: () => Date
}

const defaultDeps: RideProgressDeps = {
    createClient: () =>
        Effect.tryPromise({
            try: () => createDBServerClient(),
            catch: (cause) =>
                new CreateSbClientError({ cause, error_hash: ErrorCode.TRAINING_SB_CLIENT }),
        }),
    getProfile,
    now: () => new Date(),
}

export const getRideProgress = Effect.fn('getRideProgress')(function* (
    user: User,
    range: ProgressRange,
    deps: RideProgressDeps = defaultDeps
) {
    const supabase = yield* deps.createClient()
    const profile = yield* deps.getProfile(user)
    const today = todayIn(profile.timezone, deps.now())

    const [activities, firstActivityDate] = yield* Effect.all(
        [
            selectRidesInRange(supabase, user.id, firstAverageFrom(today, range), today),
            selectFirstActivityDate(supabase, user.id, 'ride'),
        ],
        { concurrency: 2 }
    )

    return buildSportProgress({ activities, today, range, firstActivityDate })
})
