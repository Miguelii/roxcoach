import type { User } from '@supabase/supabase-js'
import { AUTH_PAGE_PATH } from '@roxcoach/bff/core/constants/auth.constants'
import {
    COROS_OAUTH_CALLBACK_PATH,
    type CorosConnectResult,
} from '@roxcoach/bff/core/constants/coros.constants'
import { hasRoxcoachAccess } from '@roxcoach/bff/core/helpers/access.helper'
import type { CorosCallback } from '@roxcoach/bff/modules/coros/services/coros-oauth-flow.service'

type HandlerDeps = {
    siteUrl: string
    getUser: () => Promise<User | null>
}

type StartDeps = HandlerDeps & {
    start: (user: User, redirectUri: string) => Promise<string | null>
}

type CallbackDeps = HandlerDeps & {
    complete: (
        user: User,
        callback: CorosCallback,
        redirectUri: string
    ) => Promise<CorosConnectResult>
}

// `no-referrer` keeps the code and state of the callback URL out of the next request.
const redirectTo = (url: string) =>
    new Response(null, {
        status: 303,
        headers: { location: url, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
    })

const redirectWithResult = (siteUrl: string, result: CorosConnectResult) =>
    redirectTo(`${siteUrl}/integrations?tab=coros&coros=${result}`)

const runForUser = async (
    deps: HandlerDeps,
    run: (user: User) => Promise<Response>
): Promise<Response> => {
    try {
        const user = await deps.getUser()
        if (!user || !hasRoxcoachAccess(user)) return redirectTo(`${deps.siteUrl}${AUTH_PAGE_PATH}`)
        return await run(user)
    } catch {
        return redirectWithResult(deps.siteUrl, 'failed')
    }
}

export const createCorosStartHandler = (deps: StartDeps) => () =>
    runForUser(deps, async (user) => {
        const authorizeUrl = await deps.start(user, `${deps.siteUrl}${COROS_OAUTH_CALLBACK_PATH}`)
        return authorizeUrl === null
            ? redirectWithResult(deps.siteUrl, 'failed')
            : redirectTo(authorizeUrl)
    })

export const createCorosCallbackHandler = (deps: CallbackDeps) => (request: Request) =>
    runForUser(deps, async (user) => {
        const params = new URL(request.url).searchParams
        const result = await deps.complete(
            user,
            {
                state: params.get('state'),
                code: params.get('code'),
                denied: params.has('error'),
            },
            `${deps.siteUrl}${COROS_OAUTH_CALLBACK_PATH}`
        )
        return redirectWithResult(deps.siteUrl, result)
    })
