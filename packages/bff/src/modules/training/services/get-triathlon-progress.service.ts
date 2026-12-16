import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import { rangeBounds } from '@roxcoach/bff/core/utils/progress-range.utils'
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
import { buildTriathlonProgress } from '@roxcoach/bff/modules/training/helpers/build-triathlon-progress.helper'
import { pickNextEvent } from '@roxcoach/bff/modules/training/helpers/pick-next-race.helper'
import { selectTriathlonActivitiesInRange } from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@roxcoach/bff/modules/training/types'

type TriathlonProgressDeps = {
    createClient: () => Effect.Effect<TrainingClient, CreateSbClientError>
    getProfile: (user: User) => Effect.Effect<ProfileDTO, ProfileQueryError | CreateSbClientError>
    listRaces: (
        user: User,
        filter: RaceFilter
    ) => Effect.Effect<RaceDTO[], RaceQueryError | CreateSbClientError>
    now: () => Date
}

const defaultDeps: TriathlonProgressDeps = {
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

export const getTriathlonProgress = Effect.fn('getTriathlonProgress')(function* (
    user: User,
    range: ProgressRange,
    deps: TriathlonProgressDeps = defaultDeps
) {
    const supabase = yield* deps.createClient()
    const profile = yield* deps.getProfile(user)
    const today = todayIn(profile.timezone, deps.now())
    const { from } = rangeBounds(today, range)
    const [activities, races] = yield* Effect.all(
        [
            selectTriathlonActivitiesInRange(supabase, user.id, from, today),
            deps.listRaces(user, { status: ['upcoming'] }),
        ],
        { concurrency: 2 }
    )

    return buildTriathlonProgress({
        activities,
        today,
        range,
        nextRace: pickNextEvent(races, today),
    })
})
