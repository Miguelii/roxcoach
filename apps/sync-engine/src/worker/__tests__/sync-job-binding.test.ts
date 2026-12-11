// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { UnrecoverableError } from 'bullmq'
import { Data, Effect } from 'effect'
import type { SyncOutcome, SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import {
    createSyncJobProcessor,
    handleFailedSyncJob,
    LoggedSyncJobError,
    type SyncJobBinding,
} from '@sync-engine/worker/jobs/sync-job-binding'

type Result = { created: number }
type FinishCall = { payload: SyncTaskPayload; outcome: SyncOutcome<Result> }

class FakePermanentError extends Data.TaggedError('FakePermanentError')<{
    cause: unknown
    error_hash: string
}> {}

class FakeTransientError extends Data.TaggedError('FakeTransientError')<{
    cause: unknown
    error_hash: string
}> {}

type FakeSyncError = FakePermanentError | FakeTransientError

const PAYLOAD: SyncTaskPayload = {
    userId: '6f1c2c1e-6a35-4f1b-9d0e-6a7a3c0f4b21',
    startedAt: '2026-11-23T10:00:00.000Z',
}
const FAILED_ERROR_CODE = 'FAKE_SYNC_FAILED'
const SECRET_CAUSE = 'upstream said: secret-token-123'

const setup = (sync: () => Effect.Effect<Result, FakeSyncError>) => {
    const logs: LogProps[] = []
    const log = vi.fn(async (props: LogProps) => {
        logs.push(props)
    })
    const finishCalls: FinishCall[] = []
    const binding: SyncJobBinding<Result, FakeSyncError> = {
        sync,
        finish: (payload, outcome) => {
            finishCalls.push({ payload, outcome })
            return Effect.void
        },
        isPermanent: (error) => error instanceof FakePermanentError,
        failedErrorCode: FAILED_ERROR_CODE,
        prefix: 'lyftaSync',
    }
    const process = createSyncJobProcessor(binding, { log })
    return { binding, process, finishCalls, logs, log }
}

describe('createSyncJobProcessor', () => {
    it('turns a permanent sync error into UnrecoverableError with only the tag as message', async () => {
        const { process } = setup(() =>
            Effect.fail(new FakePermanentError({ cause: SECRET_CAUSE, error_hash: 'FAKE_CODE' }))
        )

        await expect(process({ data: PAYLOAD })).rejects.toBeInstanceOf(LoggedSyncJobError)
        await expect(process({ data: PAYLOAD })).rejects.toBeInstanceOf(UnrecoverableError)
        await expect(process({ data: PAYLOAD })).rejects.toHaveProperty(
            'message',
            'FakePermanentError'
        )
    })

    it('rethrows a transient error as is', async () => {
        const { process } = setup(() =>
            Effect.fail(new FakeTransientError({ cause: SECRET_CAUSE, error_hash: 'FAKE_CODE' }))
        )

        await expect(process({ data: PAYLOAD })).rejects.not.toBeInstanceOf(UnrecoverableError)
        await expect(process({ data: PAYLOAD })).rejects.toThrow('FakeTransientError FAKE_CODE')
    })

    it('returns the sync result on success', async () => {
        const { process } = setup(() => Effect.succeed({ created: 2 }))

        await expect(process({ data: PAYLOAD })).resolves.toEqual({ created: 2 })
    })
})

describe('handleFailedSyncJob', () => {
    it('does not record when the job will be retried', async () => {
        const { binding, finishCalls, logs, log } = setup(() => Effect.succeed({ created: 0 }))

        await handleFailedSyncJob(
            binding,
            { data: PAYLOAD, attemptsMade: 1, opts: { attempts: 3 } },
            new Error('FakeTransientError FAKE_CODE'),
            { log }
        )

        expect(finishCalls).toEqual([])
        expect(logs).toEqual([])
    })

    it('records failed once when the last attempt fails', async () => {
        const { binding, finishCalls, logs, log } = setup(() => Effect.succeed({ created: 0 }))

        await handleFailedSyncJob(
            binding,
            { data: PAYLOAD, attemptsMade: 3, opts: { attempts: 3 } },
            new Error('FakeTransientError FAKE_CODE'),
            { log }
        )

        expect(finishCalls).toEqual([
            { payload: PAYLOAD, outcome: { status: 'failed', errorCode: FAILED_ERROR_CODE } },
        ])
        expect(logs).toHaveLength(1)
        expect(logs[0]).toMatchObject({ level: 'error', prefix: 'lyftaSync' })
    })

    it('records failed without logging again on a LoggedSyncJobError', async () => {
        const { binding, finishCalls, logs, log } = setup(() => Effect.succeed({ created: 0 }))

        await handleFailedSyncJob(
            binding,
            { data: PAYLOAD, attemptsMade: 1, opts: { attempts: 3 } },
            new LoggedSyncJobError('FakePermanentError'),
            { log }
        )

        expect(finishCalls).toEqual([
            { payload: PAYLOAD, outcome: { status: 'failed', errorCode: FAILED_ERROR_CODE } },
        ])
        expect(logs).toEqual([])
    })

    it('records and logs failed once when BullMQ fails a stalled job as unrecoverable', async () => {
        const { binding, finishCalls, logs, log } = setup(() => Effect.succeed({ created: 0 }))

        await handleFailedSyncJob(
            binding,
            { data: PAYLOAD, attemptsMade: 1, opts: { attempts: 3 } },
            new UnrecoverableError('job stalled more than allowable limit'),
            { log }
        )

        expect(finishCalls).toEqual([
            { payload: PAYLOAD, outcome: { status: 'failed', errorCode: FAILED_ERROR_CODE } },
        ])
        expect(logs).toHaveLength(1)
        expect(logs[0]).toMatchObject({ level: 'error', prefix: 'lyftaSync' })
    })

    it('does nothing when the job is undefined', async () => {
        const { binding, finishCalls, logs, log } = setup(() => Effect.succeed({ created: 0 }))

        await handleFailedSyncJob(binding, undefined, new Error('stalled'), { log })

        expect(finishCalls).toEqual([])
        expect(logs).toEqual([])
    })
})
