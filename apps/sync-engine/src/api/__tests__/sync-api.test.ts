// @vitest-environment node
import { Effect, Layer, Logger } from 'effect'
import { HttpRouter, HttpServer } from 'effect/http'
import { afterEach, describe, expect, it } from 'vitest'
import { createSyncEngineHttpEnv } from '@roxcoach/env/sync-engine-http.env'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import { syncJobId, type SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { HttpConfig, httpConfigFromEnv } from '@sync-engine/api/http-config'
import { HttpRoutesLive } from '@sync-engine/api/routes'
import { QueueUnavailableError, SyncQueues } from '@sync-engine/api/sync-queues'
import { RedisPing, RedisUnavailableError } from '@sync-engine/shared/redis'

type AddCall = { provider: SyncProvider; payload: SyncTaskPayload; jobId: string }

type FakeOptions = { queueFails?: boolean; pingFails?: boolean }

type SyncApiHarness = {
    calls: AddCall[]
    logLines: string[]
    fetch: (request: Request) => Promise<Response>
}

const TOKEN = 'test-sync-api-token-with-32-chars-or-more'
const PAYLOAD: SyncTaskPayload = {
    userId: '3f1c2b9e-7a4d-4e2a-9b1c-5d6e7f8a9b0c',
    startedAt: '2026-12-10T08:00:00.000Z',
}

const disposers: Array<() => Promise<void>> = []

afterEach(async () => {
    await Promise.all(disposers.splice(0).map((dispose) => dispose()))
})

const fakeSyncQueues = (calls: AddCall[], fails: boolean) =>
    Layer.succeed(SyncQueues, {
        add: (provider, payload, jobId) =>
            fails
                ? Effect.fail(
                      new QueueUnavailableError({ cause: new Error('Connection is closed.') })
                  )
                : Effect.sync(() => {
                      calls.push({ provider, payload, jobId })
                      return { jobId }
                  }),
        boardQueues: [],
    })

const fakeRedisPing = (fails: boolean) =>
    Layer.succeed(RedisPing, {
        ping: fails
            ? Effect.fail(new RedisUnavailableError({ cause: new Error('Connection is closed.') }))
            : Effect.void,
    })

const recordingLogger = (logLines: string[]) =>
    Logger.layer([
        Logger.make(({ message }) => {
            logLines.push(JSON.stringify(message))
        }),
    ])

const testHttpConfig = Layer.succeed(
    HttpConfig,
    httpConfigFromEnv(
        createSyncEngineHttpEnv({ REDIS_URL: 'redis://localhost:6379', SYNC_API_TOKEN: TOKEN })
    )
)

const startSyncApi = ({
    queueFails = false,
    pingFails = false,
}: FakeOptions = {}): SyncApiHarness => {
    const calls: AddCall[] = []
    const logLines: string[] = []
    const fakes = Layer.mergeAll(
        testHttpConfig,
        fakeSyncQueues(calls, queueFails),
        fakeRedisPing(pingFails),
        recordingLogger(logLines),
        HttpServer.layerServices
    )
    const { handler, dispose } = HttpRouter.toWebHandler(
        HttpRoutesLive.pipe(Layer.provide(fakes)),
        { disableLogger: true }
    )
    disposers.push(dispose)
    return { calls, logLines, fetch: (request) => handler(request) }
}

const postSync = (
    api: SyncApiHarness,
    provider: string,
    body: Partial<SyncTaskPayload>,
    authorization: string | null
) => {
    const headers = new Headers({ 'content-type': 'application/json' })
    if (authorization !== null) headers.set('authorization', authorization)
    return api.fetch(
        new Request(`http://localhost/syncs/${provider}`, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
        })
    )
}

const getHealth = (api: SyncApiHarness) => api.fetch(new Request('http://localhost/health'))
const getLive = (api: SyncApiHarness) => api.fetch(new Request('http://localhost/live'))

describe('SyncApi', () => {
    describe('POST /syncs/:provider', () => {
        it('refuses a missing token with 401', async () => {
            const api = startSyncApi()

            const response = await postSync(api, 'zepp', PAYLOAD, null)

            expect(response.status).toBe(401)
            expect(api.calls).toHaveLength(0)
        })

        it('refuses a wrong token of another length with 401', async () => {
            const api = startSyncApi()

            const response = await postSync(api, 'zepp', PAYLOAD, 'Bearer short')

            expect(response.status).toBe(401)
            expect(api.calls).toHaveLength(0)
        })

        it('refuses a wrong token of the same length with 401', async () => {
            const api = startSyncApi()
            const sameLengthToken = 'x'.repeat(TOKEN.length)

            const response = await postSync(api, 'zepp', PAYLOAD, `Bearer ${sameLengthToken}`)

            expect(response.status).toBe(401)
            expect(api.calls).toHaveLength(0)
        })

        it('checks the token before decoding the body', async () => {
            const api = startSyncApi()

            const response = await postSync(api, 'zepp', {}, null)

            expect(response.status).toBe(401)
        })

        it('checks the token before the provider', async () => {
            const api = startSyncApi()

            const response = await postSync(api, 'garmin', {}, null)

            expect(response.status).toBe(401)
        })

        it('never echoes the token or the received Authorization value', async () => {
            const api = startSyncApi()
            const sentAuthorization = 'Bearer wrong-token-sent-by-the-client-0123456789'

            const response = await postSync(api, 'zepp', PAYLOAD, sentAuthorization)
            const body = await response.text()

            expect(response.status).toBe(401)
            expect(body).not.toContain(TOKEN)
            expect(body).not.toContain('wrong-token-sent-by-the-client')
            expect(api.logLines.join('\n')).not.toContain(TOKEN)
            expect(api.logLines.join('\n')).not.toContain('wrong-token-sent-by-the-client')
        })

        it('answers 400 on a body without userId', async () => {
            const api = startSyncApi()

            const response = await postSync(
                api,
                'zepp',
                { startedAt: PAYLOAD.startedAt },
                `Bearer ${TOKEN}`
            )

            expect(response.status).toBe(400)
            expect(api.calls).toHaveLength(0)
        })

        it('answers 400 on a startedAt that is not an ISO datetime', async () => {
            const api = startSyncApi()

            const response = await postSync(
                api,
                'zepp',
                { userId: PAYLOAD.userId, startedAt: 'yesterday' },
                `Bearer ${TOKEN}`
            )

            expect(response.status).toBe(400)
            expect(api.calls).toHaveLength(0)
        })

        it('answers 404 on an unknown provider without touching the queues', async () => {
            const api = startSyncApi()

            const response = await postSync(api, 'garmin', PAYLOAD, `Bearer ${TOKEN}`)

            expect(response.status).toBe(404)
            expect(api.calls).toHaveLength(0)
        })

        it('answers 404 on an unknown provider before decoding the body', async () => {
            const api = startSyncApi()

            const response = await postSync(api, 'garmin', {}, `Bearer ${TOKEN}`)

            expect(response.status).toBe(404)
            expect(api.calls).toHaveLength(0)
        })

        it('enqueues on the provider queue and answers 202 with the job id', async () => {
            const api = startSyncApi()
            const jobId = syncJobId('lyfta', PAYLOAD)

            const response = await postSync(api, 'lyfta', PAYLOAD, `Bearer ${TOKEN}`)

            expect(response.status).toBe(202)
            expect(await response.json()).toEqual({ jobId })
            expect(api.calls).toEqual([{ provider: 'lyfta', payload: PAYLOAD, jobId }])
        })

        it('answers 202 with the same job id when the same request comes twice', async () => {
            const api = startSyncApi()

            const first = await postSync(api, 'lyfta', PAYLOAD, `Bearer ${TOKEN}`)
            const second = await postSync(api, 'lyfta', PAYLOAD, `Bearer ${TOKEN}`)

            expect(first.status).toBe(202)
            expect(second.status).toBe(202)
            const firstBody = await first.json()
            expect(await second.json()).toEqual(firstBody)
            expect(firstBody).toEqual({ jobId: syncJobId('lyfta', PAYLOAD) })
        })

        it('answers 503 when adding the job fails', async () => {
            const api = startSyncApi({ queueFails: true })

            const response = await postSync(api, 'zepp', PAYLOAD, `Bearer ${TOKEN}`)

            expect(response.status).toBe(503)
            expect(api.logLines.join('\n')).toContain(
                'Could not prepare the sync worker or add the sync job'
            )
        })
    })

    describe('GET /health', () => {
        it('answers 200 without a token when Redis answers', async () => {
            const api = startSyncApi()

            const response = await getHealth(api)

            expect(response.status).toBe(200)
            expect(await response.json()).toEqual({ status: 'ok' })
        })

        it('answers 503 without a token when the ping fails', async () => {
            const api = startSyncApi({ pingFails: true })

            const response = await getHealth(api)

            expect(response.status).toBe(503)
            expect(api.logLines.join('\n')).toContain('Redis did not answer the health ping')
        })
    })

    describe('GET /live', () => {
        it('answers 200 without checking Redis', async () => {
            const api = startSyncApi({ pingFails: true })

            const response = await getLive(api)

            expect(response.status).toBe(200)
            expect(await response.json()).toEqual({ status: 'ok' })
            expect(api.logLines).toHaveLength(0)
        })
    })
})
