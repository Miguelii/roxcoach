import 'server-only'

import { Effect } from 'effect'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import { persistLog } from '@roxcoach/bff/lib/server-logger'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    CorosApiRequestError,
    CorosApiResponseError,
    CorosRateLimitError,
} from '@roxcoach/bff/lib/errors'
import { COROS_REQUEST_TIMEOUT_MS } from '@roxcoach/bff/modules/coros/constants'
import { isCorosUrl } from '@roxcoach/bff/modules/coros/utils/coros-url.utils'

export type CorosDeps = { fetch: typeof fetch; log: (props: LogProps) => Promise<void> }

type OnFailedResponse = (response: Response) => Effect.Effect<void>

export const DEFAULT_COROS_DEPS: CorosDeps = { fetch, log: persistLog }

export const corosResponseError = (cause: string) =>
    new CorosApiResponseError({ cause, error_hash: ErrorCode.COROS_API_RESPONSE })

export const corosRequestError = (cause: string) =>
    new CorosApiRequestError({ cause, error_hash: ErrorCode.COROS_API_REQUEST })

// Errors never carry the upstream message: it can echo the code, verifier or tokens that were sent.
export const requestCoros = Effect.fn('requestCoros')(function* (
    deps: CorosDeps,
    url: string,
    init: RequestInit = {},
    onFailedResponse: OnFailedResponse = () => Effect.void
) {
    if (!isCorosUrl(url)) return yield* corosResponseError('The URL is not a COROS host')

    const response = yield* Effect.tryPromise({
        try: () =>
            deps.fetch(url, {
                ...init,
                cache: 'no-store',
                redirect: 'error',
                signal: AbortSignal.timeout(COROS_REQUEST_TIMEOUT_MS),
            }),
        catch: () => corosRequestError('COROS request failed or timed out'),
    })
    if (response.status === 429 || response.status >= 500) yield* onFailedResponse(response)
    if (response.status === 429) {
        return yield* new CorosRateLimitError({
            cause: 'COROS answered HTTP 429',
            error_hash: ErrorCode.COROS_RATE_LIMIT,
        })
    }
    if (response.status >= 500)
        return yield* corosRequestError(`COROS answered HTTP ${response.status}`)
    return response
})
