import 'server-only'

import { Effect } from 'effect'
import type { LogMetadata } from '@roxcoach/bff/lib/log-serializer'
import type { CorosMcpSession } from '@roxcoach/bff/modules/coros/types'
import type { CorosDeps } from '@roxcoach/bff/modules/coros/services/coros-request.service'
import { readBytesUpTo } from '@roxcoach/bff/modules/coros/utils/fit-file.utils'

type CorosAnswer = LogMetadata & { step: string; received: string }

const MAX_LOGGED_BODY_BYTES = 256 * 1024
const MAX_LOGGED_FILE_BYTES = 1024

// The log table is JSON in Postgres, which refuses the zero character of binary content.
const loggableBytes = (bytes: Uint8Array): string => {
    const text = new TextDecoder().decode(bytes)
    return text.includes('\0') ? `base64:${Buffer.from(bytes).toString('base64')}` : text
}

export const loggableFileStart = (bytes: Uint8Array): string =>
    loggableBytes(bytes.subarray(0, MAX_LOGGED_FILE_BYTES))

// Product decision: an answer that cannot be used is kept as received, to fix the readers from the
// logs table. Only for MCP and file answers: an OAuth answer holds tokens and never comes here.
export const logCorosAnswer = (session: CorosMcpSession, answer: CorosAnswer, deps: CorosDeps) =>
    Effect.tryPromise(() =>
        deps.log({
            level: 'warn',
            prefix: 'corosSync',
            message: 'COROS answer that could not be used',
            metadata: answer,
            userId: session.userId,
        })
    ).pipe(Effect.ignore)

export const logCorosResponse = Effect.fn('logCorosResponse')(function* (
    session: CorosMcpSession,
    step: string,
    response: Response,
    deps: CorosDeps
) {
    const bytes = yield* Effect.tryPromise(() =>
        readBytesUpTo(response, MAX_LOGGED_BODY_BYTES)
    ).pipe(Effect.catch(() => Effect.succeed(null)))
    const received = bytes === null ? '[too large or unreadable]' : loggableBytes(bytes)
    yield* logCorosAnswer(session, { step, status: response.status, received }, deps)
})
