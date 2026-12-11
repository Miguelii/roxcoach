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
import { buildIronmanProgress } from '@roxcoach/bff/modules/training/helpers/build-ironman-progress.helper'
import { pickNextMultisportRace } from '@roxcoach/bff/modules/training/helpers/pick-next-race.helper'
import { selectIronmanActivitiesInRange } from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@roxcoach/bff/modules/training/types'

type IronmanProgressDeps = {
    createClient: () => Effect.Effect<TrainingClient, CreateSbClientError>
    getProfile: (user: User) => Effect.Effect<ProfileDTO, ProfileQueryError | CreateSbClientError>
    listRaces: (
        user: User,
        filter: RaceFilter
    ) => Effect.Effect<RaceDTO[], RaceQueryError | CreateSbClientError>
    now: () => Date
}

const defaultDeps: IronmanProgressDeps = {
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

export const getIronmanProgress = Effect.fn('getIronmanProgress')(function* (
    user: User,
    range: ProgressRange,
    deps: IronmanProgressDeps = defaultDeps
) {
    const supabase = yield* deps.createClient()
    const profile = yield* deps.getProfile(user)
    const today = todayIn(profile.timezone, deps.now())
    const { from } = rangeBounds(today, range)
    const [activities, races] = yield* Effect.all(
        [
            selectIronmanActivitiesInRange(supabase, user.id, from, today),
            deps.listRaces(user, { status: ['upcoming'] }),
        ],
        { concurrency: 2 }
    )

    return buildIronmanProgress({
        activities,
        today,
        range,
        nextRace: pickNextMultisportRace(races),
    })
})
