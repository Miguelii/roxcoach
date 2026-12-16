import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import type { EnduranceSport, ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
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
import { buildPersonalBests } from '@roxcoach/bff/modules/training/helpers/build-personal-bests.helper'
import { selectBestEffortActivities } from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@roxcoach/bff/modules/training/types'

type PersonalBestsInput = { range: ProgressRange; sport: EnduranceSport }

type PersonalBestsDeps = {
    createClient: () => Effect.Effect<TrainingClient, CreateSbClientError>
    getProfile: (user: User) => Effect.Effect<ProfileDTO, ProfileQueryError | CreateSbClientError>
    listRaces: (
        user: User,
        filter: RaceFilter
    ) => Effect.Effect<RaceDTO[], RaceQueryError | CreateSbClientError>
    now: () => Date
}

const defaultDeps: PersonalBestsDeps = {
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

export const getPersonalBests = Effect.fn('getPersonalBests')(function* (
    user: User,
    { range, sport }: PersonalBestsInput,
    deps: PersonalBestsDeps = defaultDeps
) {
    const supabase = yield* deps.createClient()
    const profile = yield* deps.getProfile(user)
    const today = todayIn(profile.timezone, deps.now())
    const { from } = rangeBounds(today, range)

    // A race stores only its total time, so it gives no result and no goal for a ride.
    const [activities, races] = yield* Effect.all(
        [
            selectBestEffortActivities(supabase, user.id, sport),
            sport === 'run'
                ? deps.listRaces(user, { status: ['upcoming', 'completed'] })
                : Effect.succeed([]),
        ],
        { concurrency: 2 }
    )

    return buildPersonalBests({ sport, activities, races, today, from })
})
