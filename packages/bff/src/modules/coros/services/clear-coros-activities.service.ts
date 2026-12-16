import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CorosConnectionNotFoundError } from '@roxcoach/bff/lib/errors'
import {
    releaseCorosClearLease,
    resetCorosCheckpoint,
    selectCorosConnection,
} from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'
import {
    createCorosAdminClient,
    DEFAULT_COROS_CONNECTION_DEPENDENCIES,
    type CorosConnectionDependencies,
} from '@roxcoach/bff/modules/coros/services/coros-connection.service'
import { takeCorosLease } from '@roxcoach/bff/modules/coros/services/take-coros-lease.service'
import {
    clearSourceActivitiesWithFiles,
    countSourceActivities,
} from '@roxcoach/bff/modules/training/services/source-activities.service'

type ClearDependencies = Pick<CorosConnectionDependencies, 'createAdminClient' | 'now'> & {
    clearActivities: (
        user: User,
        source: 'coros'
    ) => ReturnType<typeof clearSourceActivitiesWithFiles>
}

const DEFAULT_DEPENDENCIES: ClearDependencies = {
    ...DEFAULT_COROS_CONNECTION_DEPENDENCIES,
    clearActivities: clearSourceActivitiesWithFiles,
}

// The checkpoint goes first: if the delete then fails, the next sync imports again, whereas the other
// order could leave the activities gone and a checkpoint that skips them. The lease keeps a sync from
// starting meanwhile.
export const clearCorosActivities = Effect.fn('clearCorosActivities')(function* (
    user: User,
    dependencies: ClearDependencies = DEFAULT_DEPENDENCIES
) {
    const supabase = yield* createCorosAdminClient(dependencies)
    const connection = yield* selectCorosConnection(supabase, user.id)
    if (connection === null)
        return yield* new CorosConnectionNotFoundError({
            cause: 'No COROS connection exists for this user',
            error_hash: ErrorCode.COROS_NO_CONNECTION,
        })

    const startedAt = yield* takeCorosLease(supabase, user.id, dependencies.now())
    const deleted = yield* Effect.gen(function* () {
        yield* resetCorosCheckpoint(supabase, user.id, startedAt)
        return yield* dependencies.clearActivities(user, 'coros')
    }).pipe(
        Effect.ensuring(releaseCorosClearLease(supabase, user.id, startedAt).pipe(Effect.ignore))
    )
    return { deleted }
})

export const getCorosActivityCount = Effect.fn('getCorosActivityCount')(function* (user: User) {
    return { count: yield* countSourceActivities(user, 'coros') }
})
