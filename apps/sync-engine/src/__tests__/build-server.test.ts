// @vitest-environment node
import { Queue } from 'bullmq'
import { Redis } from 'ioredis'
import { afterAll, describe, expect, it } from 'vitest'
import { syncJobId, type SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import { buildServer } from '@sync-engine/build-server'
import type { SyncQueue } from '@sync-engine/queues/sync-queues'

type AddCall = { name: string; data: SyncTaskPayload; options: { jobId: string } }

type FakeQueue = SyncQueue & { calls: AddCall[] }

const TOKEN = 'test-sync-api-token-with-32-chars-or-more'
const PAYLOAD: SyncTaskPayload = {
    userId: '3f1c2b9e-7a4d-4e2a-9b1c-5d6e7f8a9b0c',
    startedAt: '2026-12-10T08:00:00.000Z',
}

const fakeQueue = (): FakeQueue => {
    const calls: AddCall[] = []
    return {
        calls,
        add: async (name, data, options) => {
            calls.push({ name, data, options })
            return { id: options.jobId }
        },
    }
}

const failingQueue = (): FakeQueue => ({
    calls: [],
    add: async () => {
        throw new Error('Connection is closed.')
    },
})

const fakeQueues = (): Record<SyncProvider, FakeQueue> => ({
    lyfta: fakeQueue(),
    zepp: fakeQueue(),
})

const answeringPing = async () => 'PONG'

const failingPing = async () => {
    throw new Error('Connection is closed.')
}

const postSync = (
    app: ReturnType<typeof buildServer>,
    provider: string,
    body: Partial<SyncTaskPayload>,
    authorization: string | null
) =>
    app.inject({
        method: 'POST',
        url: `/syncs/${provider}`,
        headers: authorization === null ? {} : { authorization },
        payload: body,
    })

describe('buildServer', () => {
    describe('POST /syncs/:provider', () => {
        it('refuses a missing token with 401', async () => {
            const queues = fakeQueues()
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })

            const response = await postSync(app, 'zepp', PAYLOAD, null)

            expect(response.statusCode).toBe(401)
            expect(response.json()).toEqual({ error: 'unauthorized' })
            expect(queues.zepp.calls).toHaveLength(0)
        })

        it('refuses a wrong token of another length with 401', async () => {
            const queues = fakeQueues()
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })

            const response = await postSync(app, 'zepp', PAYLOAD, 'Bearer short')

            expect(response.statusCode).toBe(401)
            expect(queues.zepp.calls).toHaveLength(0)
        })

        it('refuses a wrong token of the same length with 401', async () => {
            const queues = fakeQueues()
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })
            const sameLengthToken = 'x'.repeat(TOKEN.length)

            const response = await postSync(app, 'zepp', PAYLOAD, `Bearer ${sameLengthToken}`)

            expect(response.statusCode).toBe(401)
            expect(queues.zepp.calls).toHaveLength(0)
        })

        it('answers 400 on a body without userId', async () => {
            const queues = fakeQueues()
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })

            const response = await postSync(
                app,
                'zepp',
                { startedAt: PAYLOAD.startedAt },
                `Bearer ${TOKEN}`
            )

            expect(response.statusCode).toBe(400)
            expect(response.json()).toEqual({ error: 'invalid_body' })
            expect(queues.zepp.calls).toHaveLength(0)
        })

        it('answers 400 on a startedAt that is not an ISO datetime', async () => {
            const queues = fakeQueues()
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })

            const response = await postSync(
                app,
                'zepp',
                { userId: PAYLOAD.userId, startedAt: 'yesterday' },
                `Bearer ${TOKEN}`
            )

            expect(response.statusCode).toBe(400)
            expect(queues.zepp.calls).toHaveLength(0)
        })

        it('answers 404 on an unknown provider', async () => {
            const queues = fakeQueues()
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })

            const response = await postSync(app, 'strava', PAYLOAD, `Bearer ${TOKEN}`)

            expect(response.statusCode).toBe(404)
            expect(response.json()).toEqual({ error: 'unknown_provider' })
        })

        it('enqueues on the provider queue and answers 202 with the job id', async () => {
            const queues = fakeQueues()
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })
            const jobId = syncJobId('zepp', PAYLOAD)

            const response = await postSync(app, 'zepp', PAYLOAD, `Bearer ${TOKEN}`)

            expect(response.statusCode).toBe(202)
            expect(response.json()).toEqual({ jobId })
            expect(queues.zepp.calls).toEqual([{ name: 'sync', data: PAYLOAD, options: { jobId } }])
            expect(queues.lyfta.calls).toHaveLength(0)
        })

        it('answers 202 with the same job id when the same request comes twice', async () => {
            const queues = fakeQueues()
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })

            const first = await postSync(app, 'lyfta', PAYLOAD, `Bearer ${TOKEN}`)
            const second = await postSync(app, 'lyfta', PAYLOAD, `Bearer ${TOKEN}`)

            expect(first.statusCode).toBe(202)
            expect(second.statusCode).toBe(202)
            expect(second.json()).toEqual(first.json())
            expect(first.json()).toEqual({ jobId: syncJobId('lyfta', PAYLOAD) })
        })

        it('answers 503 when adding the job fails', async () => {
            const queues = { lyfta: fakeQueue(), zepp: failingQueue() }
            const app = buildServer({ queues, pingRedis: answeringPing, token: TOKEN })

            const response = await postSync(app, 'zepp', PAYLOAD, `Bearer ${TOKEN}`)

            expect(response.statusCode).toBe(503)
            expect(response.json()).toEqual({ error: 'queue_unavailable' })
        })
    })

    describe('GET /health', () => {
        it('health answers 200 when Redis answers', async () => {
            const app = buildServer({
                queues: fakeQueues(),
                pingRedis: answeringPing,
                token: TOKEN,
            })

            const response = await app.inject({ method: 'GET', url: '/health' })

            expect(response.statusCode).toBe(200)
            expect(response.json()).toEqual({ status: 'ok' })
        })

        it('health answers 503 when the ping fails', async () => {
            const app = buildServer({ queues: fakeQueues(), pingRedis: failingPing, token: TOKEN })

            const response = await app.inject({ method: 'GET', url: '/health' })

            expect(response.statusCode).toBe(503)
            expect(response.json()).toEqual({ error: 'redis_unavailable' })
        })
    })

    describe('Bull Board', () => {
        const connection = new Redis({ lazyConnect: true, maxRetriesPerRequest: null })
        const boardQueues = [
            new Queue('sync-lyfta', { connection }),
            new Queue('sync-zepp', { connection }),
        ]

        afterAll(async () => {
            await Promise.all(boardQueues.map((queue) => queue.close()))
            connection.disconnect()
        })

        it('bull board answers 401 without credentials', async () => {
            const app = buildServer({
                queues: fakeQueues(),
                pingRedis: answeringPing,
                token: TOKEN,
                bullBoard: { queues: boardQueues, user: 'admin', password: 'board-password' },
            })

            const response = await app.inject({ method: 'GET', url: '/admin/queues' })

            expect(response.statusCode).toBe(401)
            expect(response.headers['www-authenticate']).toContain('Basic')
        })

        it('serves the board with the right credentials', async () => {
            const app = buildServer({
                queues: fakeQueues(),
                pingRedis: answeringPing,
                token: TOKEN,
                bullBoard: { queues: boardQueues, user: 'admin', password: 'board-password' },
            })
            const credentials = Buffer.from('admin:board-password').toString('base64')

            const response = await app.inject({
                method: 'GET',
                url: '/admin/queues',
                headers: { authorization: `Basic ${credentials}` },
            })

            expect(response.statusCode).toBe(200)
        })

        it('refuses a wrong board password with 401', async () => {
            const app = buildServer({
                queues: fakeQueues(),
                pingRedis: answeringPing,
                token: TOKEN,
                bullBoard: { queues: boardQueues, user: 'admin', password: 'board-password' },
            })
            const credentials = Buffer.from('admin:wrong-password').toString('base64')

            const response = await app.inject({
                method: 'GET',
                url: '/admin/queues',
                headers: { authorization: `Basic ${credentials}` },
            })

            expect(response.statusCode).toBe(401)
            expect(response.json()).toEqual({ error: 'unauthorized' })
        })

        it('is not served when no credentials are configured', async () => {
            const app = buildServer({
                queues: fakeQueues(),
                pingRedis: answeringPing,
                token: TOKEN,
            })

            const response = await app.inject({ method: 'GET', url: '/admin/queues' })

            expect(response.statusCode).toBe(404)
        })
    })
})
