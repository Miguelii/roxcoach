import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@/_bff/core/db/server'
import { ErrorCode } from '@/_bff/lib/error-codes'
import { CreateSbClientError } from '@/_bff/lib/errors'
import { getWeeklyGoalsWithClient } from '@/_bff/modules/athlete/services/get-weekly-goals-with-client.service'

export const getWeeklyGoals = Effect.fn('getWeeklyGoals')(function* (user: User) {
    const supabase = yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.ATHLETE_GOALS_SB_CLIENT }),
    })

    return yield* getWeeklyGoalsWithClient(supabase, user.id)
})
