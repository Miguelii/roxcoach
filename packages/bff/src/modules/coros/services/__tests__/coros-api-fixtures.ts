import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import type { CorosMetadata } from '@roxcoach/bff/modules/coros/types'

export type ApiCall = { url: string; body: string; headers: Headers; redirect?: RequestRedirect }

export const ORIGIN = 'https://mcpeu.coros.com'

export const METADATA: CorosMetadata = {
    issuer: ORIGIN,
    authorizationEndpoint: `${ORIGIN}/oauth2/authorize`,
    tokenEndpoint: `${ORIGIN}/oauth2/token`,
    registrationEndpoint: `${ORIGIN}/connect/register`,
    revocationEndpoint: `${ORIGIN}/oauth2/revoke`,
}

export const WIRE_METADATA = {
    issuer: ORIGIN,
    authorization_endpoint: METADATA.authorizationEndpoint,
    token_endpoint: METADATA.tokenEndpoint,
    registration_endpoint: METADATA.registrationEndpoint,
    revocation_endpoint: METADATA.revocationEndpoint,
}

export const WIRE_TOKENS = {
    access_token: 'access-1',
    refresh_token: 'refresh-1',
    expires_in: 2_591_999,
}

export const toolResult = (text: string, isError = false) => ({
    jsonrpc: '2.0',
    id: 1,
    result: { content: [{ type: 'text', text }], isError },
})

export const makeCorosApi = (answer: (call: ApiCall) => Response | Error) => {
    const calls: ApiCall[] = []
    const fakeFetch: typeof fetch = async (input, init) => {
        const call: ApiCall = {
            url: String(input),
            body: String(init?.body ?? ''),
            headers: new Headers(init?.headers),
            redirect: init?.redirect,
        }
        calls.push(call)
        const outcome = answer(call)
        if (outcome instanceof Error) throw outcome
        return outcome
    }
    const logs: LogProps[] = []
    const log = async (props: LogProps) => {
        logs.push(props)
    }
    return { calls, logs, api: { fetch: fakeFetch, log } }
}
