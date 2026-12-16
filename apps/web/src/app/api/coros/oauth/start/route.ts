import { connection } from 'next/server'
import { Effect } from 'effect'
import { Logger } from '@roxcoach/bff/lib/request-logger'
import { createCorosStartHandler } from '@roxcoach/bff/modules/coros/helpers/oauth-handlers.helper'
import { startCorosAuthorization } from '@roxcoach/bff/modules/coros/services/coros-oauth-flow.service'
import { ClientEnv } from '@/env/client'
import { getRouteUser } from '@/lib/get-route-user'

const handler = createCorosStartHandler({
    siteUrl: ClientEnv.NEXT_PUBLIC_WEBSITE_URL,
    getUser: () => getRouteUser('corosSession'),
    start: (user, redirectUri) =>
        Effect.runPromise(
            startCorosAuthorization(user, redirectUri).pipe(
                Effect.catch((error) => {
                    Logger({ level: 'error', prefix: 'corosOAuthStart', error, userId: user.id })
                    return Effect.succeed(null)
                })
            )
        ),
})

// Without it the build may prerender this handler and store one answer for every athlete.
export const GET = async () => {
    await connection()
    return handler()
}
