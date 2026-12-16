// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isCorosUrl, parseRegionArg, readMcpBody, runCorosProbe } from '../coros-mcp-probe'

type Call = { url: string; body: string; authorization: string | null }

const ORIGIN = 'https://mcpeu.coros.com'
const METADATA = {
    issuer: ORIGIN,
    authorization_endpoint: `${ORIGIN}/oauth2/authorize`,
    token_endpoint: `${ORIGIN}/oauth2/token`,
    registration_endpoint: `${ORIGIN}/connect/register`,
    revocation_endpoint: `${ORIGIN}/oauth2/revoke`,
}

const tokensNumbered = (count: number) => ({
    access_token: `access-${count}`,
    refresh_token: `refresh-${count}`,
    expires_in: 60,
})

const RECORDS = [
    'Sport Records (2 records)',
    '1. Outdoor Run \u2014 2026-10-07',
    '   startTimestamp=1791356400 | endTimestamp=1791360000',
    '   LabelId: 480000000000000002 | SportType: 100',
    '2. Outdoor Run \u2014 2026-10-06',
    '   LabelId: 480000000000000001 | SportType: 100',
].join('\n')
const FIT_LINK = 'https://s3eu.coros.com/fit/private-name.fit'
const FIT = new TextEncoder().encode('12345678.FIT0000')

const toolAnswer = (text: string) => ({
    jsonrpc: '2.0',
    id: 1,
    result: { content: [{ type: 'text', text: JSON.stringify(text) }] },
})

function setup({
    mcpStatus = 200,
    metadata = METADATA,
    stateSuffix = '',
    records = RECORDS,
    link = `1. file\n   ${FIT_LINK}`,
} = {}) {
    const calls: Call[] = []
    const lines: string[] = []
    const saved = new Map<string, string>()
    let issuedTokens = 0
    const fakeFetch: typeof fetch = async (input, init) => {
        const url = String(input)
        calls.push({
            url,
            body: String(init?.body ?? ''),
            authorization: new Headers(init?.headers).get('authorization'),
        })
        if (url.includes('/.well-known/')) return Response.json(metadata)
        if (url.endsWith('/connect/register')) return Response.json({ client_id: 'client-1' })
        if (url.endsWith('/oauth2/token')) {
            issuedTokens += 1
            return Response.json(tokensNumbered(issuedTokens))
        }
        if (url.endsWith('/oauth2/revoke')) return new Response(null, { status: 200 })
        if (url === FIT_LINK) return new Response(FIT)
        const body = String(init?.body ?? '')
        if (body.includes('querySportRecords'))
            return Response.json(toolAnswer(records), { status: mcpStatus })
        if (body.includes('queryActivityFitFileDownloadUrls'))
            return Response.json(toolAnswer(link), { status: mcpStatus })
        return Response.json({ result: {} }, { status: mcpStatus })
    }
    const run = () =>
        runCorosProbe({
            origin: ORIGIN,
            fetch: fakeFetch,
            now: () => new Date('2026-12-16T12:00:00Z'),
            waitForCallback: async (authorizeUrl) => {
                const state = new URL(authorizeUrl).searchParams.get('state')
                return new URL(
                    `http://127.0.0.1:43123/callback?code=code-1&state=${state}${stateSuffix}`
                )
            },
            save: async (name, content) => {
                saved.set(name, content)
            },
            print: (line) => lines.push(line),
        })
    return { calls, lines, saved, run }
}

describe('runCorosProbe', () => {
    it('reads the contract with the rotated token, then revokes it', async () => {
        const { calls, saved, run } = setup()
        await run()
        const mcpCalls = calls.filter((call) => call.url === `${ORIGIN}/mcp`)
        expect(mcpCalls).toHaveLength(6)
        expect(new Set(mcpCalls.map((call) => call.authorization))).toEqual(
            new Set(['Bearer access-2'])
        )
        expect(mcpCalls[2].body).toContain('"startDate":"20251221","endDate":"20261216"')
        expect(saved.size).toBe(6)
        expect(calls.at(-1)?.url).toBe(METADATA.revocation_endpoint)
        expect(calls.at(-1)?.body).toContain('token=refresh-2')
    })

    it('follows the calls of the sync for one activity and prints only safe facts', async () => {
        const { calls, lines, run } = setup()
        await run()

        const fitCalls = calls.filter((call) => call.body.includes('FitFile'))
        expect(fitCalls).toHaveLength(2)
        for (const call of fitCalls)
            expect(JSON.parse(call.body).params.arguments).toEqual({
                labelId: '480000000000000002',
                sportType: 100,
            })
        expect(calls.find((call) => call.url === FIT_LINK)?.authorization).toBeNull()
        const output = lines.join('\n')
        expect(output).toContain('2 announced, 2 read, newest first, 1 with an end time')
        expect(output).toContain('FIT download: 16 bytes, FIT signature: true')
        expect(output).not.toMatch(/48000000|private-name|2026-10/u)
    })

    it('says when COROS refuses the link and downloads nothing', async () => {
        const { calls, lines, run } = setup({ link: 'Tool call anomalies detected. High risk.' })
        await run()

        expect(lines).toContain('fit-link: refused by COROS (tool call anomalies)')
        expect(calls.some((call) => call.url === FIT_LINK)).toBe(false)
    })

    it('never requests a link outside COROS', async () => {
        const { calls, lines, run } = setup({ link: 'https://example.com/a.fit' })
        await run()

        expect(lines).toContain('FIT link: not a COROS host, not downloaded')
        expect(calls.some((call) => call.url.includes('example.com'))).toBe(false)
    })

    it('asks for no FIT when the account has no activity', async () => {
        const { calls, lines, run } = setup({ records: 'No sport records found from a to b.' })
        await run()

        expect(lines).toContain('No activity could be read: FIT calls skipped')
        expect(calls.some((call) => call.body.includes('FitFile'))).toBe(false)
    })

    it('never prints or saves a token or the code', async () => {
        const { lines, saved, run } = setup()
        await run()
        const output = [...lines, ...saved.values()].join('\n')
        expect(output).not.toMatch(/access-\d|refresh-\d|code-1/u)
    })

    it('revokes the token when an MCP call fails', async () => {
        const { calls, run } = setup({ mcpStatus: 500 })
        await expect(run()).rejects.toThrow('initialize answered HTTP 500')
        expect(calls.at(-1)?.url).toBe(METADATA.revocation_endpoint)
    })

    it('stops before the token exchange when the state does not match', async () => {
        const { calls, run } = setup({ stateSuffix: 'x' })
        await expect(run()).rejects.toThrow('OAuth state mismatch')
        expect(calls.some((call) => call.url === METADATA.token_endpoint)).toBe(false)
    })

    it('rejects metadata that points outside COROS', async () => {
        const { calls, run } = setup({
            metadata: { ...METADATA, token_endpoint: 'https://example.com/token' },
        })
        await expect(run()).rejects.toThrow('Not an HTTPS COROS host')
        expect(calls).toHaveLength(1)
    })
})

describe('isCorosUrl', () => {
    it.each([
        ['https://mcpus.coros.com/mcp', true],
        ['http://mcpus.coros.com/mcp', false],
        ['https://coros.com.example.com', false],
        ['https://evilcoros.com', false],
        ['not a url', false],
    ])('checks %s', (value, expected) => {
        expect(isCorosUrl(value)).toBe(expected)
    })
})

describe('parseRegionArg', () => {
    it('uses the gateway by default and a regional host when asked', () => {
        expect(parseRegionArg()).toEqual({ ok: true, origin: 'https://mcp.coros.com' })
        expect(parseRegionArg('us')).toEqual({ ok: true, origin: 'https://mcpus.coros.com' })
        expect(parseRegionArg('toString')).toEqual({ ok: false })
    })
})

describe('readMcpBody', () => {
    it('returns JSON as is and the last event of a stream', () => {
        expect(readMcpBody('{"a":1}', 'application/json')).toBe('{"a":1}')
        expect(readMcpBody('data: {"a":1}\n\ndata: {"a":2}\n\n', 'text/event-stream')).toBe(
            '{"a":2}'
        )
    })
})
