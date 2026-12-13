// @vitest-environment node
import { AbortTaskRunError } from '@trigger.dev/sdk'
import { Data, Effect, Match } from 'effect'
import { describe, expect, it, vi } from 'vitest'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { runTriggerSyncJob } from '@roxcoach/bff/lib/trigger-sync-job'

class PermanentSyncError extends Data.TaggedError('PermanentSyncError')<{
    error_hash: string
}> {}

class TransientSyncError extends Data.TaggedError('TransientSyncError')<{
    error_hash: string
}> {}

const PAYLOAD: SyncTaskPayload = {
    userId: '6f1c2c1e-6a35-4f1b-9d0e-6a7a3c0f4b21',
    startedAt: '2026-11-23T10:00:00.000Z',
}

const createDependencies = (
    sync: () => Effect.Effect<string, PermanentSyncError | TransientSyncError>
) => ({
    sync: () => sync(),
    finish: vi.fn(() => Effect.void),
    isPermanent: (error: PermanentSyncError | TransientSyncError) =>
        Match.value(error).pipe(
            Match.tag('PermanentSyncError', () => true),
            Match.tag('TransientSyncError', () => false),
            Match.exhaustive
        ),
    failedErrorCode: 'LYFTA_SYNC_FAILED',
    prefix: 'lyftaSync' as const,
    log: vi.fn(async () => {}),
})

describe('runTriggerSyncJob', () => {
    it('aborts permanent sync failures so Trigger.dev will not retry them', async () => {
        const dependencies = createDependencies(() =>
            Effect.fail(new PermanentSyncError({ error_hash: 'LYFTA_CREDENTIAL' }))
        )

        await expect(runTriggerSyncJob(PAYLOAD, dependencies)).rejects.toBeInstanceOf(
            AbortTaskRunError
        )
        expect(dependencies.finish).toHaveBeenCalledOnce()
    })

    it('keeps transient sync failures retryable by Trigger.dev', async () => {
        const dependencies = createDependencies(() =>
            Effect.fail(new TransientSyncError({ error_hash: 'LYFTA_NETWORK' }))
        )

        await expect(runTriggerSyncJob(PAYLOAD, dependencies)).rejects.toThrow(
            'TransientSyncError LYFTA_NETWORK'
        )
        expect(dependencies.finish).not.toHaveBeenCalled()
    })
})
