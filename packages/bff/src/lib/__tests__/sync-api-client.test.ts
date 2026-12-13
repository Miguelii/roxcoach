// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { enqueueSync } from '@roxcoach/bff/lib/sync-api-client'

type SyncApiAnswer = { jobId?: string; error?: string }

const PAYLOAD: SyncTaskPayload = {
    userId: '6f1c2c1e-6a35-4f1b-9d0e-6a7a3c0f4b21',
    startedAt: '2026-11-23T10:00:00.000Z',
}
const SYNC_API_URL = 'https://sync.example.com'
const SYNC_API_TOKEN = 'test-sync-api-token-0123456789abcdef'

const jsonResponse = (status: number, body: SyncApiAnswer) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    })

const fakeFetch = (answer: () => Promise<Response>) => vi.fn<typeof fetch>(answer)

// SyncApiClientEnv reads the environment when it is first imported, so the URL is unset before a fresh
// import: the test never depends on a local value.
const importWithoutSyncApiUrl = async () => {
    vi.stubEnv('SYNC_API_URL', '')
    vi.stubEnv('SYNC_API_TOKEN', SYNC_API_TOKEN)
    vi.resetModules()
    return import('@roxcoach/bff/lib/sync-api-client')
}

describe('enqueueSync', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it('posts the payload to /syncs/<provider> with the bearer token and returns the job id as id', async () => {
        const fetch = fakeFetch(async () => jsonResponse(202, { jobId: 'zepp_job' }))

        const result = await enqueueSync('zepp', PAYLOAD, {
            backend: 'sync-engine',
            fetch,
            url: SYNC_API_URL,
            token: SYNC_API_TOKEN,
        })

        expect(result).toEqual({ id: 'zepp_job' })
        expect(fetch).toHaveBeenCalledTimes(1)
        const [url, init] = fetch.mock.calls[0] ?? []
        expect(String(url)).toBe(`${SYNC_API_URL}/syncs/zepp`)
        expect(init?.method).toBe('POST')
        expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${SYNC_API_TOKEN}`)
        expect(new Headers(init?.headers).get('content-type')).toBe('application/json')
        expect(JSON.parse(String(init?.body))).toEqual(PAYLOAD)
        expect(init?.signal).toBeInstanceOf(AbortSignal)
    })

    it('sends syncs to Trigger.dev only when that backend is explicitly selected', async () => {
        const triggerTask = vi.fn(async () => ({ id: 'trigger-run' }))
        const fetch = fakeFetch(async () => jsonResponse(202, { jobId: 'bullmq-job' }))

        const result = await enqueueSync('lyfta', PAYLOAD, {
            backend: 'trigger',
            triggerTask,
            fetch,
        })

        expect(result).toEqual({ id: 'trigger-run' })
        expect(triggerTask).toHaveBeenCalledWith(
            'sync-lyfta-workouts',
            PAYLOAD,
            `lyfta:${PAYLOAD.userId}:${PAYLOAD.startedAt}`
        )
        expect(fetch).not.toHaveBeenCalled()
    })

    it('rejects on a non-2xx answer', async () => {
        const fetch = fakeFetch(async () => jsonResponse(503, { error: 'queue_unavailable' }))

        const enqueued = enqueueSync('lyfta', PAYLOAD, {
            backend: 'sync-engine',
            fetch,
            url: SYNC_API_URL,
            token: SYNC_API_TOKEN,
        })

        await expect(enqueued).rejects.toThrow('503')
        await expect(enqueued).rejects.not.toThrow(SYNC_API_TOKEN)
    })

    it('rejects when the answer carries no job id', async () => {
        const fetch = fakeFetch(async () => jsonResponse(202, {}))

        await expect(
            enqueueSync('lyfta', PAYLOAD, {
                backend: 'sync-engine',
                fetch,
                url: SYNC_API_URL,
                token: SYNC_API_TOKEN,
            })
        ).rejects.toThrow()
    })

    it('rejects on a network error', async () => {
        const fetch = fakeFetch(async () => {
            throw new TypeError(`fetch failed for https://user:${SYNC_API_TOKEN}@sync.example.com`)
        })

        const enqueued = enqueueSync('lyfta', PAYLOAD, {
            backend: 'sync-engine',
            fetch,
            url: SYNC_API_URL,
            token: SYNC_API_TOKEN,
        })

        await expect(enqueued).rejects.toThrow()
        await expect(enqueued).rejects.not.toThrow(SYNC_API_TOKEN)
        await expect(enqueued).rejects.not.toThrow('sync.example.com')
    })

    it('rejects without calling fetch when SYNC_API_URL is unset', async () => {
        const { enqueueSync: enqueueWithoutUrl } = await importWithoutSyncApiUrl()
        const fetch = fakeFetch(async () => jsonResponse(202, { jobId: 'zepp_job' }))

        await expect(
            enqueueWithoutUrl('zepp', PAYLOAD, { backend: 'sync-engine', fetch })
        ).rejects.toThrow('SYNC_API_URL is not configured')
        expect(fetch).not.toHaveBeenCalled()
    })
})
