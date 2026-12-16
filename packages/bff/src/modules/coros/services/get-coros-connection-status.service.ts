import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { corosSyncResultSchema } from '@roxcoach/bff/core/constants/coros.constants'
import { toSyncState } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { selectCorosConnection } from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'
import {
    corosAvailable,
    DEFAULT_COROS_REQUEST_DEPENDENCIES,
    type CorosRequestDependencies,
} from '@roxcoach/bff/modules/coros/services/coros-availability.service'
import { createCorosAdminClient } from '@roxcoach/bff/modules/coros/services/coros-connection.service'
import type { CorosConnectionStatus } from '@roxcoach/bff/modules/coros/types'

export const getCorosConnectionStatus = Effect.fn('getCorosConnectionStatus')(function* (
    user: User,
    dependencies: CorosRequestDependencies = DEFAULT_COROS_REQUEST_DEPENDENCIES
) {
    const available = yield* corosAvailable(dependencies.isEnabled)
    const connection = available
        ? yield* selectCorosConnection(yield* createCorosAdminClient(dependencies), user.id)
        : null
    const status: CorosConnectionStatus = {
        available,
        connected: connection !== null && !connection.needsReconnect,
        needsReconnect: connection?.needsReconnect ?? false,
        lastSyncedAt: connection?.lastSyncedAt ?? null,
        sync: toSyncState(
            connection?.sync ?? null,
            corosSyncResultSchema,
            ErrorCode.COROS_SYNC_FAILED,
            dependencies.now()
        ),
    }
    return status
})
