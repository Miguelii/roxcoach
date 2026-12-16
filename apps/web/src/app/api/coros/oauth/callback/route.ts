import { connection } from 'next/server'
import { Effect } from 'effect'
import { Logger } from '@roxcoach/bff/lib/request-logger'
import { createCorosCallbackHandler } from '@roxcoach/bff/modules/coros/helpers/oauth-handlers.helper'
import { completeCorosAuthorization } from '@roxcoach/bff/modules/coros/services/coros-oauth-flow.service'
import { ClientEnv } from '@/env/client'
import { getRouteUser } from '@/lib/get-route-user'

const handler = createCorosCallbackHandler({
    siteUrl: ClientEnv.NEXT_PUBLIC_WEBSITE_URL,
    getUser: () => getRouteUser('corosSession'),
    complete: (user, callback, redirectUri) =>
        Effect.runPromise(
            completeCorosAuthorization(user, callback, redirectUri).pipe(
                Effect.tapError((error) =>
                    Effect.sync(() =>
                        Logger({
                            level: 'error',
                            prefix: 'corosOAuthCallback',
                            error,
                            userId: user.id,
                        })
                    )
                ),
                Effect.catchTag('CorosOAuthStateError', () => Effect.succeed('expired' as const)),
                Effect.catch(() => Effect.succeed('failed' as const))
            )
        ),
})

// Without it the build may prerender this handler and store one answer for every athlete.
export const GET = async (request: Request) => {
    await connection()
    return handler(request)
}
