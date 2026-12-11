import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError } from '@roxcoach/bff/lib/errors'
import { getAthleteTimezoneWithClient } from '@roxcoach/bff/modules/athlete/services/get-athlete-timezone-with-client.service'

export const getAthleteTimezone = Effect.fn('getAthleteTimezone')(function* (user: User) {
    const supabase = yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.ATHLETE_SB_CLIENT }),
    })

    return yield* getAthleteTimezoneWithClient(supabase, user.id)
})
