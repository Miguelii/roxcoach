import 'server-only'

import { Effect } from 'effect'
import { SYNC_LEASE_STALE_MS } from '@roxcoach/bff/core/constants/sync.constants'
import type { createDBAdminClient } from '@roxcoach/bff/core/db/admin'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CorosSyncInProgressError } from '@roxcoach/bff/lib/errors'
import { takeCorosSyncLease } from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'

export const takeCorosLease = Effect.fn('takeCorosLease')(function* (
    supabase: ReturnType<typeof createDBAdminClient>,
    userId: string,
    now: Date
) {
    const startedAt = now.toISOString()
    const staleBefore = new Date(now.getTime() - SYNC_LEASE_STALE_MS).toISOString()
    const taken = yield* takeCorosSyncLease(supabase, userId, startedAt, staleBefore)
    if (!taken)
        return yield* new CorosSyncInProgressError({
            cause: 'A COROS sync is already running for this user',
            error_hash: ErrorCode.COROS_SYNC_IN_PROGRESS,
        })
    return startedAt
})
