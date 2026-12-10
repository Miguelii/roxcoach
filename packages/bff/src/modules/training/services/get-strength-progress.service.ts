import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import { rangeBounds } from '@roxcoach/bff/core/utils/progress-range.utils'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError, type ProfileQueryError } from '@roxcoach/bff/lib/errors'
import { getAthleteTimezone } from '@roxcoach/bff/modules/athlete/services/get-athlete-timezone.service'
import { buildStrengthProgress } from '@roxcoach/bff/modules/training/helpers/build-strength-progress.helper'
import { selectStrengthWorkoutsInRange } from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@roxcoach/bff/modules/training/types'

type StrengthProgressDeps = {
    createClient: () => Effect.Effect<TrainingClient, CreateSbClientError>
    getTimezone: (user: User) => Effect.Effect<string, ProfileQueryError | CreateSbClientError>
    now: () => Date
}

const defaultDeps: StrengthProgressDeps = {
    createClient: () =>
        Effect.tryPromise({
            try: () => createDBServerClient(),
            catch: (cause) =>
                new CreateSbClientError({ cause, error_hash: ErrorCode.TRAINING_SB_CLIENT }),
        }),
    getTimezone: getAthleteTimezone,
    now: () => new Date(),
}

export const getStrengthProgress = Effect.fn('getStrengthProgress')(function* (
    user: User,
    range: ProgressRange,
    deps: StrengthProgressDeps = defaultDeps
) {
    const supabase = yield* deps.createClient()
    const timezone = yield* deps.getTimezone(user)
    const today = todayIn(timezone, deps.now())
    const { from } = rangeBounds(today, range)

    const workouts = yield* selectStrengthWorkoutsInRange(supabase, user.id, from, today)

    return buildStrengthProgress({
        range,
        today,
        workouts,
        sets: workouts.flatMap((workout) => workout.sets),
    })
})
