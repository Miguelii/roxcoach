import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import type { DashboardMode } from '@roxcoach/bff/core/constants/athlete.constants'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError } from '@roxcoach/bff/lib/errors'
import { updateDashboardMode } from '@roxcoach/bff/modules/athlete/repositories/athlete-profiles.repository'

export const setDashboardMode = Effect.fn('setDashboardMode')(function* (
    user: User,
    mode: DashboardMode
) {
    const supabase = yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.ATHLETE_SB_CLIENT }),
    })

    yield* updateDashboardMode(supabase, user.id, mode)
    return { status: 200 as const }
})
