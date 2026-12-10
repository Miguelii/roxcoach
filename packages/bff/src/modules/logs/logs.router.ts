import 'server-only'

import { router } from '@roxcoach/bff/trpc/server'
import { GET_LOGS_PROTECTED_CONTROLLER } from '@roxcoach/bff/modules/logs/controllers/get-logs.controller'

export const LOGS_ROUTER = router({
    getAll: GET_LOGS_PROTECTED_CONTROLLER,
})
