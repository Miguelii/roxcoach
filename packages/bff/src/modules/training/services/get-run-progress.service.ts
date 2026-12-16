import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { ROLLING_WEEKS, type ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import { rangeBounds } from '@roxcoach/bff/core/utils/progress-range.utils'
import { addDays } from '@roxcoach/bff/core/utils/week-dates.utils'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    CreateSbClientError,
    type ProfileQueryError,
    type RaceQueryError,
} from '@roxcoach/bff/lib/errors'
import { getProfile } from '@roxcoach/bff/modules/athlete/services/get-profile.service'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'
import { listRaces } from '@roxcoach/bff/modules/races/services/list-races.service'
import type { RaceDTO, RaceFilter } from '@roxcoach/bff/modules/races/types'
import { buildRunProgress } from '@roxcoach/bff/modules/training/helpers/build-run-progress.helper'
import { pickGoalRace } from '@roxcoach/bff/modules/training/helpers/pick-goal-race.helper'
import {
    selectFirstRunDate,
    selectRunsInRange,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@roxcoach/bff/modules/training/types'

type RunProgressDeps = {
    createClient: () => Effect.Effect<TrainingClient, CreateSbClientError>
    getProfile: (user: User) => Effect.Effect<ProfileDTO, ProfileQueryError | CreateSbClientError>
    listRaces: (
        user: User,
        filter: RaceFilter
    ) => Effect.Effect<RaceDTO[], RaceQueryError | CreateSbClientError>
    now: () => Date
}

const defaultDeps: RunProgressDeps = {
    createClient: () =>
        Effect.tryPromise({
            try: () => createDBServerClient(),
            catch: (cause) =>
                new CreateSbClientError({ cause, error_hash: ErrorCode.TRAINING_SB_CLIENT }),
        }),
    getProfile,
    listRaces,
    now: () => new Date(),
}

export const getRunProgress = Effect.fn('getRunProgress')(function* (
    user: User,
    range: ProgressRange,
    deps: RunProgressDeps = defaultDeps
) {
    const supabase = yield* deps.createClient()
    const profile = yield* deps.getProfile(user)
    const today = todayIn(profile.timezone, deps.now())
    const { from } = rangeBounds(today, range)
    const firstAverageFrom = addDays(from, -7 * (ROLLING_WEEKS - 1))

    const [runs, firstRunDate, races] = yield* Effect.all(
        [
            selectRunsInRange(supabase, user.id, firstAverageFrom, today),
            selectFirstRunDate(supabase, user.id),
            deps.listRaces(user, { status: ['upcoming'] }),
        ],
        { concurrency: 3 }
    )

    const heartRates = { maxHr: profile.maxHr, restingHr: profile.restingHr }

    return buildRunProgress({
        runs,
        today,
        range,
        zoneBounds: zoneBoundsBpm(heartRates),
        heartRates,
        goalRace: pickGoalRace(races),
        firstRunDate,
    })
})
