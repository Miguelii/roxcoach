import 'server-only'

import { router } from '@roxcoach/bff/trpc/server'
import { CLEAR_COROS_ACTIVITIES_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/coros/controllers/clear-activities.controller'
import { DISCONNECT_COROS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/coros/controllers/disconnect.controller'
import { GET_COROS_ACTIVITY_COUNT_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/coros/controllers/get-activity-count.controller'
import { GET_COROS_CONNECTION_STATUS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/coros/controllers/get-connection-status.controller'
import { SYNC_COROS_ACTIVITIES_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/coros/controllers/sync-activities.controller'

export const COROS_ROUTER = router({
    getConnectionStatus: GET_COROS_CONNECTION_STATUS_PROTECTED_CONTROLLER,
    syncActivities: SYNC_COROS_ACTIVITIES_PROTECTED_CONTROLLER,
    clearActivities: CLEAR_COROS_ACTIVITIES_PROTECTED_CONTROLLER,
    getActivityCount: GET_COROS_ACTIVITY_COUNT_PROTECTED_CONTROLLER,
    disconnect: DISCONNECT_COROS_PROTECTED_CONTROLLER,
})
