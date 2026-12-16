import 'server-only'

import { Effect } from 'effect'
import { z } from 'zod'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CorosSessionExpiredError, CorosToolRefusedError } from '@roxcoach/bff/lib/errors'
import {
    COROS_CLIENT_NAME,
    COROS_MCP_PROTOCOL_VERSION,
} from '@roxcoach/bff/modules/coros/constants'
import {
    corosResponseError,
    DEFAULT_COROS_DEPS,
    requestCoros,
    type CorosDeps,
} from '@roxcoach/bff/modules/coros/services/coros-request.service'
import {
    logCorosAnswer,
    logCorosResponse,
} from '@roxcoach/bff/modules/coros/services/log-coros-answer.service'
import type { CorosMcpSession } from '@roxcoach/bff/modules/coros/types'
import { corosMcpUrl } from '@roxcoach/bff/modules/coros/utils/coros-url.utils'
import { readMcpBody } from '@roxcoach/bff/modules/coros/utils/mcp-body.utils'
import { isAnomalyRefusal } from '@roxcoach/bff/modules/coros/utils/tool-text.utils'

type ToolArguments = Record<string, string | number>

type McpParams = {
    protocolVersion?: string
    capabilities?: Record<string, never>
    clientInfo?: { name: string; version: string }
    name?: string
    arguments?: ToolArguments
}

const answerSchema = z.object({ result: z.unknown() })
const initializeSchema = z.looseObject({})
const toolResultSchema = z.object({
    isError: z.boolean().optional(),
    content: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })),
})

const callMcp = Effect.fn('callCorosMcp')(function* <T>(
    session: CorosMcpSession,
    method: string,
    params: McpParams,
    schema: z.ZodType<T>,
    deps: CorosDeps
) {
    const step = params.name ?? method
    const response = yield* requestCoros(
        deps,
        corosMcpUrl(session.issuer),
        {
            method: 'POST',
            headers: {
                authorization: `Bearer ${session.accessToken}`,
                accept: 'application/json, text/event-stream',
                'content-type': 'application/json',
            },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        },
        (failed) => logCorosResponse(session, step, failed, deps)
    )
    if (response.status === 401) {
        return yield* new CorosSessionExpiredError({
            cause: 'COROS rejected the access token',
            error_hash: ErrorCode.COROS_SESSION_EXPIRED,
        })
    }
    if (!response.ok) {
        yield* logCorosResponse(session, step, response, deps)
        return yield* corosResponseError(`COROS MCP answered HTTP ${response.status}`)
    }

    const body = yield* Effect.tryPromise({
        try: () => response.text(),
        catch: () => corosResponseError('COROS MCP answer could not be read'),
    })
    const logBody = logCorosAnswer(session, { step, status: response.status, received: body }, deps)
    const json = yield* Effect.try({
        try: () => JSON.parse(readMcpBody(body, response.headers.get('content-type') ?? '')),
        catch: () => corosResponseError('COROS MCP answered invalid JSON'),
    }).pipe(Effect.tapError(() => logBody))
    const answer = answerSchema.safeParse(json)
    const result = answer.success ? schema.safeParse(answer.data.result) : answer
    if (!result.success) {
        yield* logBody
        return yield* corosResponseError('COROS MCP answer has an unexpected shape')
    }
    return result.data
})

export const openCorosMcp = Effect.fn('openCorosMcp')(function* (
    session: CorosMcpSession,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) {
    yield* callMcp(
        session,
        'initialize',
        {
            protocolVersion: COROS_MCP_PROTOCOL_VERSION,
            capabilities: {},
            clientInfo: { name: COROS_CLIENT_NAME, version: '1.0.0' },
        },
        initializeSchema,
        deps
    )
})

export const corosToolRefused = (tool: string) =>
    new CorosToolRefusedError({
        cause: `COROS refused the tool ${tool}`,
        error_hash: ErrorCode.COROS_TOOL_REFUSED,
    })

export const callCorosTool = Effect.fn('callCorosTool')(function* (
    session: CorosMcpSession,
    name: string,
    args: ToolArguments,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) {
    const result = yield* callMcp(
        session,
        'tools/call',
        { name, arguments: args },
        toolResultSchema,
        deps
    )
    const text = result.content.map((item) => item.text ?? '').join('\n')
    if (isAnomalyRefusal(text)) {
        yield* logCorosAnswer(session, { step: name, received: text }, deps)
        return yield* corosToolRefused(name)
    }
    return { text, isError: result.isError === true }
})
