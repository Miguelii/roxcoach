import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError } from '@roxcoach/bff/lib/errors'
import { selectProfile } from '@roxcoach/bff/modules/athlete/repositories/athlete-profiles.repository'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'

const DEFAULT_PROFILE: ProfileDTO = {
    displayName: '',
    timezone: 'Europe/Lisbon',
    maxHr: null,
    restingHr: null,
    hyroxDivision: null,
    weeklyHoursCap: null,
    notes: null,
    dashboardMode: 'triathlon',
}

export const getProfile = Effect.fn('getProfile')(function* (user: User) {
    const supabase = yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.ATHLETE_SB_CLIENT }),
    })

    const profile = yield* selectProfile(supabase, user.id)
    return profile ?? DEFAULT_PROFILE
})
