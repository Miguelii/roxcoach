import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@/_bff/core/db'
import { ErrorCode } from '@/_bff/lib/error-codes'
import { CreateSbClientError } from '@/_bff/lib/errors'
import {
    selectTimezone,
    type ProfilesClient,
} from '@/_bff/modules/athlete/repositories/athlete-profiles.repository'

export const getAthleteTimezoneWithClient = Effect.fn('getAthleteTimezoneWithClient')(function* (
    supabase: ProfilesClient,
    userId: string
) {
    return yield* selectTimezone(supabase, userId)
})

export const getAthleteTimezone = Effect.fn('getAthleteTimezone')(function* (user: User) {
    const supabase = yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.ATHLETE_SB_CLIENT }),
    })

    return yield* getAthleteTimezoneWithClient(supabase, user.id)
})
