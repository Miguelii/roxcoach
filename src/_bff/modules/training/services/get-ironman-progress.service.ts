import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@/_bff/core/db'
import type { ProgressRange } from '@/_bff/core/constants/progress.constants'
import { todayIn } from '@/_bff/core/utils/date.utils'
import { rangeBounds } from '@/_bff/core/utils/progress-range.utils'
import { ErrorCode } from '@/_bff/lib/error-codes'
import { CreateSbClientError, type ProfileQueryError, type RaceQueryError } from '@/_bff/lib/errors'
import { getProfile } from '@/_bff/modules/athlete/services/get-profile.service'
import type { ProfileDTO } from '@/_bff/modules/athlete/types'
import { listRaces } from '@/_bff/modules/races/services/list-races.service'
import type { RaceDTO, RaceFilter } from '@/_bff/modules/races/types'
import { buildIronmanProgress } from '@/_bff/modules/training/helpers/build-ironman-progress.helper'
import { pickNextMultisportRace } from '@/_bff/modules/training/helpers/pick-next-race.helper'
import { selectIronmanActivitiesInRange } from '@/_bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@/_bff/modules/training/types'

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

// Runs as the signed-in user (publishable key). An empty history yields weeks of zeros, and no
// upcoming multisport race a null next race.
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
