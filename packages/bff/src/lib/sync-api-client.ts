import 'server-only'

import { z } from 'zod'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import { SYNC_TRIGGER_TASK_IDS } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { SYNC_BACKEND, type SyncBackend } from '@roxcoach/bff/lib/sync-backend.flag'
import { triggerTask } from '@roxcoach/bff/lib/trigger-client'
import { SyncApiClientEnv } from '@roxcoach/env/sync-api-client.env'

type EnqueueSyncDependencies = {
    backend?: SyncBackend
    fetch?: typeof fetch
    url?: string
    token?: string
    timeoutMs?: number
    triggerTask?: typeof triggerTask
}

const ENQUEUE_SYNC_TIMEOUT_MS = 5000

const enqueuedSyncSchema = z.object({ jobId: z.string().min(1) })

const postToSyncApi = async (
    doFetch: typeof fetch,
    url: URL,
    token: string,
    payload: SyncTaskPayload,
    timeoutMs: number
): Promise<Response> => {
    try {
        return await doFetch(url, {
            method: 'POST',
            headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(timeoutMs),
        })
    } catch {
        throw new Error('Could not reach the sync API')
    }
}

export async function enqueueSync(
    provider: SyncProvider,
    payload: SyncTaskPayload,
    dependencies: EnqueueSyncDependencies = {}
): Promise<{ id: string }> {
    const backend = dependencies.backend ?? (await SYNC_BACKEND())
    if (backend === 'trigger') {
        const enqueue = dependencies.triggerTask ?? triggerTask
        const idempotencyKey = `${provider}:${payload.userId}:${payload.startedAt}`
        return enqueue(SYNC_TRIGGER_TASK_IDS[provider], payload, idempotencyKey)
    }

    const baseUrl = dependencies.url ?? SyncApiClientEnv.SYNC_API_URL
    const token = dependencies.token ?? SyncApiClientEnv.SYNC_API_TOKEN
    if (baseUrl === undefined) throw new Error('SYNC_API_URL is not configured')
    if (token === undefined) throw new Error('SYNC_API_TOKEN is not configured')

    const response = await postToSyncApi(
        dependencies.fetch ?? fetch,
        new URL(`/syncs/${provider}`, baseUrl),
        token,
        payload,
        dependencies.timeoutMs ?? ENQUEUE_SYNC_TIMEOUT_MS
    )
    if (!response.ok) throw new Error(`The sync API answered ${response.status}`)

    const body = enqueuedSyncSchema.safeParse(await response.json().catch(() => null))
    if (!body.success) throw new Error('The sync API answered without a job id')
    return { id: body.data.jobId }
}
