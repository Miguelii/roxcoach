// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { callCorosTool, openCorosMcp } from '@roxcoach/bff/modules/coros/services/coros-mcp.service'
import type { CorosDeps } from '@roxcoach/bff/modules/coros/services/coros-request.service'
import {
    makeCorosApi,
    ORIGIN,
    toolResult,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-api-fixtures'
import { ANOMALY_TEXT } from '@roxcoach/bff/modules/coros/services/__tests__/coros-text-samples'

const SESSION = { issuer: ORIGIN, accessToken: 'access-1', userId: 'user-1' }

const call = (api: CorosDeps) => callCorosTool(SESSION, 'querySportRecords', { limit: 1 }, api)

describe('callCorosTool', () => {
    it('posts a JSON-RPC call with the bearer token to the region of the connection', async () => {
        const { api, calls } = makeCorosApi(() => Response.json(toolResult('hello')))

        expect(await Effect.runPromise(call(api))).toEqual({ text: 'hello', isError: false })
        expect(calls[0].url).toBe(`${ORIGIN}/mcp`)
        expect(calls[0].headers.get('authorization')).toBe('Bearer access-1')
        expect(JSON.parse(calls[0].body)).toMatchObject({
            method: 'tools/call',
            params: { name: 'querySportRecords', arguments: { limit: 1 } },
        })
    })

    it('reads an answer sent as an event stream', async () => {
        const { api } = makeCorosApi(
            () =>
                new Response(`data: ${JSON.stringify(toolResult('streamed'))}\n\n`, {
                    headers: { 'content-type': 'text/event-stream' },
                })
        )

        expect(await Effect.runPromise(call(api))).toEqual({
            text: 'streamed',
            isError: false,
        })
    })

    it.each([true, false])('fails as refused on an anomaly (tool error: %s)', async (isError) => {
        const { api } = makeCorosApi(() => Response.json(toolResult(ANOMALY_TEXT, isError)))

        const exit = await Effect.runPromiseExit(call(api))

        expect(failureTag(exit)).toBe('CorosToolRefusedError')
        expect(JSON.stringify(exit)).not.toContain('anomalies')
    })

    it.each([
        [401, 'CorosSessionExpiredError'],
        [429, 'CorosRateLimitError'],
        [503, 'CorosApiRequestError'],
    ])('maps HTTP %i to %s', async (status, tag) => {
        const { api } = makeCorosApi(() => new Response('', { status }))

        expect(failureTag(await Effect.runPromiseExit(call(api)))).toBe(tag)
    })

    it.each(['not json', '{"jsonrpc":"2.0","id":1,"error":{"code":-32602,"message":"x"}}'])(
        'refuses the malformed answer %s',
        async (body) => {
            const { api } = makeCorosApi(() => new Response(body))

            expect(failureTag(await Effect.runPromiseExit(call(api)))).toBe('CorosApiResponseError')
        }
    )
})

describe('callCorosTool logs', () => {
    it.each([
        [400, '{"error":"bad request"}'],
        [429, 'slow down'],
        [503, '<html>maintenance</html>'],
        [200, 'not json'],
    ])('keeps exactly what COROS sent with HTTP %i', async (status, body) => {
        const { api, logs } = makeCorosApi(() => new Response(body, { status }))

        await Effect.runPromiseExit(call(api))

        expect(logs).toEqual([
            {
                level: 'warn',
                prefix: 'corosSync',
                message: 'COROS answer that could not be used',
                metadata: { step: 'querySportRecords', status, received: body },
                userId: 'user-1',
            },
        ])
    })

    it('keeps the text of a refusal, and never the access token', async () => {
        const { api, logs } = makeCorosApi(() => Response.json(toolResult(ANOMALY_TEXT)))

        await Effect.runPromiseExit(call(api))

        expect(logs).toMatchObject([{ metadata: { received: ANOMALY_TEXT } }])
        expect(JSON.stringify(logs)).not.toContain('access-1')
    })

    it('logs nothing for an answer that can be used', async () => {
        const { api, logs } = makeCorosApi(() => Response.json(toolResult('hello')))

        await Effect.runPromise(call(api))

        expect(logs).toEqual([])
    })

    it('keeps the failure when the log cannot be written', async () => {
        const { api } = makeCorosApi(() => new Response('', { status: 400 }))
        const failingLog = () => Promise.reject(new Error('down'))

        const exit = await Effect.runPromiseExit(call({ ...api, log: failingLog }))

        expect(failureTag(exit)).toBe('CorosApiResponseError')
    })
})

describe('openCorosMcp', () => {
    it('initializes the protocol before any tool call', async () => {
        const { api, calls } = makeCorosApi(() => Response.json({ jsonrpc: '2.0', result: {} }))

        await Effect.runPromise(openCorosMcp(SESSION, api))

        expect(JSON.parse(calls[0].body)).toMatchObject({
            method: 'initialize',
            params: { protocolVersion: '2025-06-18' },
        })
    })
})
