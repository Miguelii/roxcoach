import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import type {
    CreateSbClientError,
    ProfileQueryError,
    RaceQueryError,
} from '@roxcoach/bff/lib/errors'
import { getProfile } from '@roxcoach/bff/modules/athlete/services/get-profile.service'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'
import { listRaces } from '@roxcoach/bff/modules/races/services/list-races.service'
import type { RaceDTO, RaceFilter } from '@roxcoach/bff/modules/races/types'
import { buildNextRace } from '@roxcoach/bff/modules/training/helpers/build-next-race.helper'

type NextRaceDeps = {
    getProfile: (user: User) => Effect.Effect<ProfileDTO, ProfileQueryError | CreateSbClientError>
    listRaces: (
        user: User,
        filter: RaceFilter
    ) => Effect.Effect<RaceDTO[], RaceQueryError | CreateSbClientError>
    now: () => Date
}

const defaultDeps: NextRaceDeps = { getProfile, listRaces, now: () => new Date() }

export const getNextRace = Effect.fn('getNextRace')(function* (
    user: User,
    deps: NextRaceDeps = defaultDeps
) {
    const [profile, races] = yield* Effect.all(
        [deps.getProfile(user), deps.listRaces(user, { status: ['upcoming'] })],
        { concurrency: 2 }
    )

    return buildNextRace(races, todayIn(profile.timezone, deps.now()))
})
