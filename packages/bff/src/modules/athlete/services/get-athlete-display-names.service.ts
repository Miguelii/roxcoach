import 'server-only'

import { Effect } from 'effect'
import { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError } from '@roxcoach/bff/lib/errors'
import { selectDisplayNames } from '@roxcoach/bff/modules/athlete/repositories/athlete-profiles.repository'

type DisplayNamesDependencies = {
    createAdminClient: () => ReturnType<typeof createDBAdminClient>
}

const DEFAULT_DEPENDENCIES: DisplayNamesDependencies = { createAdminClient: createDBAdminClient }

export const getAthleteDisplayNames = Effect.fn('getAthleteDisplayNames')(function* (
    userIds: string[],
    dependencies: DisplayNamesDependencies = DEFAULT_DEPENDENCIES
) {
    if (userIds.length === 0) return new Map<string, string>()

    const supabase = yield* Effect.try({
        try: dependencies.createAdminClient,
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.ATHLETE_SB_CLIENT }),
    })
    return yield* selectDisplayNames(supabase, userIds)
})
