// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import {
    buildCorosAuthorizeUrl,
    discoverCoros,
    exchangeCorosCode,
    refreshCorosTokens,
    registerCorosClient,
} from '@roxcoach/bff/modules/coros/services/coros-oauth-api.service'
import type { CorosDeps } from '@roxcoach/bff/modules/coros/services/coros-request.service'
import {
    makeCorosApi,
    METADATA,
    ORIGIN,
    WIRE_METADATA,
    WIRE_TOKENS,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-api-fixtures'

const CALLBACK = 'https://roxcoach.test/api/coros/oauth/callback'

describe('discoverCoros', () => {
    it('reads the regional server behind the gateway without following redirects', async () => {
        const { api, calls } = makeCorosApi(() => Response.json(WIRE_METADATA))

        const metadata = await Effect.runPromise(discoverCoros('https://mcp.coros.com', api))

        expect(metadata).toEqual(METADATA)
        expect(calls[0].url).toBe('https://mcp.coros.com/.well-known/oauth-authorization-server')
        expect(calls[0].redirect).toBe('error')
    })

    it.each(['issuer', 'token_endpoint', 'authorization_endpoint'])(
        'refuses metadata whose %s is outside COROS',
        async (field) => {
            const { api } = makeCorosApi(() =>
                Response.json({ ...WIRE_METADATA, [field]: 'https://example.com/x' })
            )

            const exit = await Effect.runPromiseExit(discoverCoros(ORIGIN, api))

            expect(failureTag(exit)).toBe('CorosApiResponseError')
        }
    )

    it('never requests an origin outside COROS', async () => {
        const { api, calls } = makeCorosApi(() => Response.json(WIRE_METADATA))

        const exit = await Effect.runPromiseExit(discoverCoros('https://example.com', api))

        expect(failureTag(exit)).toBe('CorosApiResponseError')
        expect(calls).toHaveLength(0)
    })
})

describe('registerCorosClient', () => {
    it('registers a public client with the exact callback', async () => {
        const { api, calls } = makeCorosApi(() => Response.json({ client_id: 'client-1' }))

        const clientId = await Effect.runPromise(registerCorosClient(METADATA, CALLBACK, api))

        expect(clientId).toBe('client-1')
        expect(JSON.parse(calls[0].body)).toMatchObject({
            redirect_uris: [CALLBACK],
            token_endpoint_auth_method: 'none',
        })
    })
})

describe('buildCorosAuthorizeUrl', () => {
    it('sends PKCE S256, the state and the MCP resource of the region', () => {
        const url = new URL(
            buildCorosAuthorizeUrl(METADATA, {
                clientId: 'client-1',
                redirectUri: CALLBACK,
                state: 'state-1',
                // RFC 7636, appendix B.
                verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
            })
        )

        expect(url.origin + url.pathname).toBe(METADATA.authorizationEndpoint)
        expect(Object.fromEntries(url.searchParams)).toEqual({
            response_type: 'code',
            client_id: 'client-1',
            redirect_uri: CALLBACK,
            scope: 'openid offline_access mcp.tools',
            code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
            code_challenge_method: 'S256',
            resource: `${ORIGIN}/mcp`,
            state: 'state-1',
        })
    })
})

describe('COROS tokens', () => {
    const exchange = (api: CorosDeps) =>
        exchangeCorosCode(
            METADATA,
            { clientId: 'client-1', code: 'code-1', verifier: 'verifier-1', redirectUri: CALLBACK },
            api
        )

    it('exchanges a code with its verifier', async () => {
        const { api, calls } = makeCorosApi(() => Response.json(WIRE_TOKENS))

        expect(await Effect.runPromise(exchange(api))).toEqual({
            accessToken: 'access-1',
            refreshToken: 'refresh-1',
            expiresInS: 2_591_999,
        })
        expect(Object.fromEntries(new URLSearchParams(calls[0].body))).toEqual({
            grant_type: 'authorization_code',
            client_id: 'client-1',
            code: 'code-1',
            code_verifier: 'verifier-1',
            redirect_uri: CALLBACK,
        })
    })

    it.each([
        [400, 'CorosSessionExpiredError'],
        [401, 'CorosSessionExpiredError'],
        [429, 'CorosRateLimitError'],
        [500, 'CorosApiRequestError'],
        [404, 'CorosApiResponseError'],
    ])('maps a refresh answered with HTTP %i to %s', async (status, tag) => {
        const { api } = makeCorosApi(() => Response.json({ error: 'x' }, { status }))

        const exit = await Effect.runPromiseExit(
            refreshCorosTokens(METADATA, 'client-1', 'refresh-0', api)
        )

        expect(failureTag(exit)).toBe(tag)
    })

    it('maps a network failure to a transient error and never leaks the secrets', async () => {
        const { api } = makeCorosApi(() => new Error('refresh-0 leaked'))

        const exit = await Effect.runPromiseExit(
            refreshCorosTokens(METADATA, 'client-1', 'refresh-0', api)
        )

        expect(failureTag(exit)).toBe('CorosApiRequestError')
        expect(JSON.stringify(exit)).not.toContain('refresh-0')
    })

    it('refuses an answer without a refresh token', async () => {
        const { api } = makeCorosApi(() =>
            Response.json({ ...WIRE_TOKENS, refresh_token: undefined })
        )

        expect(failureTag(await Effect.runPromiseExit(exchange(api)))).toBe('CorosApiResponseError')
    })
})
