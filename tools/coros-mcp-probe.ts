// Run with: pnpm dlx tsx tools/coros-mcp-probe.ts [eu | us | cn]
// Registers a public OAuth client at COROS, waits for the account owner to sign in, then reads the
// activity list and the FIT of one activity (two of the 50 daily downloads). Tokens stay in memory and
// are revoked at the end. The raw answers hold personal data: they go to a private temporary folder,
// never to the repository.

import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'

type Region = keyof typeof REGION_ORIGINS

type RegionArg = { ok: true; origin: string } | { ok: false }

type McpParams = {
    protocolVersion?: string
    capabilities?: Record<string, never>
    clientInfo?: { name: string; version: string }
    name?: string
    arguments?:
        | { startDate: string; endDate: string; limit?: number }
        | { labelId: string; sportType: number }
}

type ProbedActivity = { labelId: string; sportType: number }

type ProbeOptions = {
    origin: string
    fetch: typeof fetch
    now: () => Date
    waitForCallback: (authorizeUrl: string) => Promise<URL>
    save: (name: string, content: string) => Promise<void>
    print: (line: string) => void
}

const GATEWAY_ORIGIN = 'https://mcp.coros.com'
const REGION_ORIGINS = {
    eu: 'https://mcpeu.coros.com',
    us: 'https://mcpus.coros.com',
    cn: 'https://mcpcn.coros.com',
} as const
const CALLBACK_PORT = 43_123
const REDIRECT_URI = `http://127.0.0.1:${CALLBACK_PORT}/callback`
const SCOPES = 'openid offline_access mcp.tools'
const REQUEST_TIMEOUT_MS = 30_000
const LOGIN_TIMEOUT_MS = 10 * 60 * 1000
const HISTORY_DAYS = 360
const DAY_MS = 86_400_000

const RECORD_IDENTIFIERS = /LabelId:\s*(\d+)\s*\|\s*SportType:\s*(\d+)/giu

const corosUrl = z.url().refine(isCorosUrl, 'Not an HTTPS COROS host')

const metadataSchema = z.object({
    issuer: corosUrl,
    authorization_endpoint: corosUrl,
    token_endpoint: corosUrl,
    registration_endpoint: corosUrl,
    revocation_endpoint: corosUrl,
})
const clientSchema = z.object({ client_id: z.string().min(1) })
const tokenSchema = z.object({
    access_token: z.string().min(1),
    refresh_token: z.string().min(1),
    expires_in: z.number(),
})

const toolAnswerSchema = z.object({
    result: z.object({ content: z.array(z.object({ text: z.string().optional() })) }),
})

const unescapedText = (text: string): string => {
    try {
        return z.string().parse(JSON.parse(text))
    } catch {
        return text
    }
}

const toolText = (body: string): string => {
    try {
        const answer = toolAnswerSchema.parse(JSON.parse(body))
        return answer.result.content.map(({ text }) => unescapedText(text ?? '')).join('\n')
    } catch {
        return ''
    }
}

const orderOf = (dates: string[]): string => {
    const first = dates.at(0) ?? ''
    const last = dates.at(-1) ?? ''
    if (first === last) return 'order unknown'
    return first > last ? 'newest first' : 'oldest first'
}

// Facts that are safe to share: no date, name or id.
const describeRecords = (text: string): string => {
    const announced = /\((\d+) records?\)/iu.exec(text)?.[1] ?? 'none'
    const read = [...text.matchAll(RECORD_IDENTIFIERS)].length
    const dates = [...text.matchAll(/^\s*\d+\.\s.*?(\d{4}-\d{2}-\d{2})/gmu)].map(([, date]) => date)
    const withEnd = [...text.matchAll(/endTimestamp=\d+/gu)].length
    return `${announced} announced, ${read} read, ${orderOf(dates)}, ${withEnd} with an end time`
}

const firstActivity = (text: string): ProbedActivity | null => {
    const [match] = text.matchAll(RECORD_IDENTIFIERS)
    return match === undefined ? null : { labelId: match[1], sportType: Number(match[2]) }
}

export function isCorosUrl(value: string): boolean {
    if (!URL.canParse(value)) return false
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname.endsWith('.coros.com')
}

const isRegion = (value: string): value is Region => Object.hasOwn(REGION_ORIGINS, value)

export function parseRegionArg(arg?: string): RegionArg {
    if (arg === undefined) return { ok: true, origin: GATEWAY_ORIGIN }
    return isRegion(arg) ? { ok: true, origin: REGION_ORIGINS[arg] } : { ok: false }
}

export function readMcpBody(body: string, contentType: string): string {
    if (!contentType.includes('text/event-stream')) return body
    const events = body
        .split(/\r?\n\r?\n/u)
        .map((event) =>
            event
                .split(/\r?\n/u)
                .filter((line) => line.startsWith('data:'))
                .map((line) => line.slice('data:'.length).trimStart())
                .join('\n')
        )
        .filter((data) => data.length > 0)
    return events.at(-1) ?? ''
}

const compactDate = (date: Date) => date.toISOString().slice(0, 10).replaceAll('-', '')

export async function runCorosProbe(options: ProbeOptions): Promise<void> {
    const request = async (step: string, url: string, init: RequestInit = {}) => {
        const response = await options.fetch(url, {
            ...init,
            redirect: 'error',
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        })
        if (!response.ok) throw new Error(`${step} answered HTTP ${response.status}`)
        return response
    }
    const postForm = (step: string, url: string, form: Record<string, string>) =>
        request(step, url, { method: 'POST', body: new URLSearchParams(form) })

    const metadataResponse = await request(
        'Discovery',
        `${options.origin}/.well-known/oauth-authorization-server`
    )
    const metadata = metadataSchema.parse(await metadataResponse.json())
    const mcpUrl = `${new URL(metadata.issuer).origin}/mcp`
    options.print(`Issuer: ${metadata.issuer}`)

    const registration = await request('Registration', metadata.registration_endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            client_name: 'MCP contract probe',
            redirect_uris: [REDIRECT_URI],
            grant_types: ['authorization_code', 'refresh_token'],
            response_types: ['code'],
            scope: SCOPES,
            token_endpoint_auth_method: 'none',
        }),
    })
    const { client_id: clientId } = clientSchema.parse(await registration.json())
    options.print('Registration: OK')

    const verifier = randomBytes(48).toString('base64url')
    const state = randomBytes(32).toString('base64url')
    const authorizeUrl = new URL(metadata.authorization_endpoint)
    authorizeUrl.search = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: REDIRECT_URI,
        scope: SCOPES,
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256',
        resource: mcpUrl,
        state,
    }).toString()

    const callback = await options.waitForCallback(authorizeUrl.toString())
    if (callback.searchParams.get('state') !== state) throw new Error('OAuth state mismatch')
    const code = callback.searchParams.get('code')
    if (code === null) throw new Error('COROS returned no authorization code')

    const issued = tokenSchema.parse(
        await (
            await postForm('Token exchange', metadata.token_endpoint, {
                grant_type: 'authorization_code',
                client_id: clientId,
                code,
                redirect_uri: REDIRECT_URI,
                code_verifier: verifier,
            })
        ).json()
    )
    options.print(`Token exchange: OK, expires in ${issued.expires_in} s`)

    let tokens = issued
    const revoke = async () => {
        await postForm('Revocation', metadata.revocation_endpoint, {
            client_id: clientId,
            token: tokens.refresh_token,
            token_type_hint: 'refresh_token',
        })
        options.print('Revocation: OK')
    }

    const callMcp = async (name: string, method: string, params: McpParams) => {
        const response = await request(name, mcpUrl, {
            method: 'POST',
            headers: {
                authorization: `Bearer ${tokens.access_token}`,
                accept: 'application/json, text/event-stream',
                'content-type': 'application/json',
            },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        })
        const body = readMcpBody(await response.text(), response.headers.get('content-type') ?? '')
        await options.save(`${name}.json`, body)
        options.print(`${name}: ${body.length} characters`)
        const text = toolText(body)
        if (/Tool call anomalies detected/iu.test(text))
            options.print(`${name}: refused by COROS (tool call anomalies)`)
        return text
    }

    const listRecords = async (name: string, args: McpParams['arguments']) => {
        const text = await callMcp(name, 'tools/call', {
            name: 'querySportRecords',
            arguments: args,
        })
        options.print(`${name}: ${describeRecords(text)}`)
        return text
    }

    const downloadLink = async (text: string) => {
        const link = /https?:\/\/[^\s"'<>)\]]+/u.exec(text)?.[0]
        if (link === undefined) {
            options.print('FIT link: none in the answer')
            return
        }
        if (!isCorosUrl(link)) {
            options.print('FIT link: not a COROS host, not downloaded')
            return
        }
        const file = new Uint8Array(await (await request('FIT download', link)).arrayBuffer())
        const isFit = new TextDecoder('latin1').decode(file.subarray(8, 12)) === '.FIT'
        options.print(`FIT download: ${file.byteLength} bytes, FIT signature: ${isFit}`)
    }

    try {
        tokens = tokenSchema.parse(
            await (
                await postForm('Token refresh', metadata.token_endpoint, {
                    grant_type: 'refresh_token',
                    client_id: clientId,
                    refresh_token: issued.refresh_token,
                })
            ).json()
        )
        const rotated = tokens.refresh_token !== issued.refresh_token
        options.print(`Token refresh: OK, refresh token rotated: ${rotated}`)

        const endDate = compactDate(options.now())
        const startDate = compactDate(new Date(options.now().getTime() - HISTORY_DAYS * DAY_MS))
        const range = { startDate, endDate }

        await callMcp('initialize', 'initialize', {
            protocolVersion: '2025-06-18',
            capabilities: {},
            clientInfo: { name: 'mcp-contract-probe', version: '1.0.0' },
        })
        await callMcp('tools', 'tools/list', {})
        const records = await listRecords('records-default-limit', range)
        await listRecords('records-high-limit', { ...range, limit: 500 })

        const activity = firstActivity(records)
        if (activity === null) {
            options.print('No activity could be read: FIT calls skipped')
            return
        }
        const linkText = await callMcp('fit-link', 'tools/call', {
            name: 'queryActivityFitFileDownloadUrls',
            arguments: activity,
        })
        await downloadLink(linkText)
        await callMcp('fit-file', 'tools/call', {
            name: 'downloadActivityFitFiles',
            arguments: activity,
        })
    } finally {
        await revoke().catch(() => {
            options.print('Revocation failed: remove the connection in the COROS account')
        })
    }
}

const waitForLocalCallback = (authorizeUrl: string): Promise<URL> =>
    new Promise((resolve, reject) => {
        const server = createServer((incoming, response) => {
            const url = new URL(incoming.url ?? '/', REDIRECT_URI)
            if (url.pathname !== '/callback') {
                response.writeHead(404).end()
                return
            }
            response.end('Done. You can close this tab.')
            clearTimeout(timer)
            server.close()
            resolve(url)
        })
        const timer = setTimeout(() => {
            server.close()
            reject(new Error('Nobody signed in within 10 minutes'))
        }, LOGIN_TIMEOUT_MS)
        server.on('error', (error) => {
            clearTimeout(timer)
            reject(error)
        })
        server.listen(CALLBACK_PORT, '127.0.0.1', () => {
            console.log(`Open this link and sign in to COROS:\n${authorizeUrl}`)
        })
    })

async function main() {
    const region = parseRegionArg(process.argv[2])
    if (!region.ok) {
        console.log('Usage: coros-mcp-probe.ts [eu | us | cn]')
        process.exitCode = 1
        return
    }
    const folder = await mkdtemp(join(tmpdir(), 'coros-mcp-probe-'))
    console.log(`Answers folder: ${folder}`)
    try {
        await runCorosProbe({
            origin: region.origin,
            fetch,
            now: () => new Date(),
            waitForCallback: waitForLocalCallback,
            save: (name, content) => writeFile(join(folder, name), content, { mode: 0o600 }),
            print: console.log,
        })
    } catch (error) {
        console.log(error instanceof Error ? `Probe failed: ${error.message}` : 'Probe failed')
        process.exitCode = 1
    }
}

if (process.argv[1]?.endsWith('coros-mcp-probe.ts')) void main()
