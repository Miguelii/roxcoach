import 'server-only'

import { Cause, Effect, Exit } from 'effect'
import { Logger } from '@roxcoach/bff/lib/request-logger'
import { getSession } from '@roxcoach/bff/modules/auth/services/get-session.service'

// The proxy matcher excludes `api/`, so a route authenticates itself: `getSession()` asks Supabase
// Auth (not the JWT claims). A failed lookup is logged with tag and error_hash only and thrown.
export const getRouteUser = async (logPrefix: string) => {
    const exit = await Effect.runPromiseExit(getSession())
    if (Exit.isSuccess(exit)) return exit.value
    const failure = exit.cause.reasons.find(Cause.isFailReason)
    Logger({
        level: 'error',
        prefix: logPrefix,
        metadata: { tag: failure?.error._tag ?? 'Defect', error_hash: failure?.error.error_hash },
    })
    throw new Error('Session lookup failed')
}
