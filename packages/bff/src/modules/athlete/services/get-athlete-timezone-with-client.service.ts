import 'server-only'

import { Effect } from 'effect'
import {
    selectTimezone,
    type ProfilesClient,
} from '@roxcoach/bff/modules/athlete/repositories/athlete-profiles.repository'

export const getAthleteTimezoneWithClient = Effect.fn('getAthleteTimezoneWithClient')(function* (
    supabase: ProfilesClient,
    userId: string
) {
    return yield* selectTimezone(supabase, userId)
})
