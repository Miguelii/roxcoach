import 'server-only'

import { Effect } from 'effect'
import type { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import { selectAthleteUserIds } from '@roxcoach/bff/modules/athlete/repositories/athlete-profiles.repository'

export const listAthleteUserIds = Effect.fn('listAthleteUserIds')(function* (
    supabase: ReturnType<typeof createDBAdminClient>
) {
    return yield* selectAthleteUserIds(supabase)
})
