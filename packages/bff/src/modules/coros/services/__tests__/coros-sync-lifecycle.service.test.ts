// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { ActivityWriteError } from '@roxcoach/bff/lib/errors'
import { makeFakeAdminDb, ok, type Call } from '@roxcoach/bff/lib/fake-admin-db'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { clearCorosActivities } from '@roxcoach/bff/modules/coros/services/clear-coros-activities.service'
import { finishCorosSyncRun } from '@roxcoach/bff/modules/coros/services/finish-coros-sync.service'
import { startCorosSync } from '@roxcoach/bff/modules/coros/services/start-coros-sync.service'
import {
    connectionRow,
    NOW,
    STARTED_AT,
    USER,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-connection-fixtures'
import { isPermanentCorosSyncError } from '@roxcoach/bff/modules/coros/utils/sync-errors.utils'

type Setup = { connected?: boolean; needsReconnect?: boolean; leaseTaken?: boolean }

const makeDb = ({ connected = true, needsReconnect = false, leaseTaken = true }: Setup = {}) =>
    makeFakeAdminDb((call: Call) => {
        if (call.op === 'select')
            return ok(connected ? connectionRow({ needs_reconnect: needsReconnect }) : null)
        const takesLease = call.filters.some(([column]) => column === 'or')
        return ok(takesLease && !leaseTaken ? null : { user_id: USER.id })
    })

const setupStart = (options: Setup & { enabled?: boolean } = {}) => {
    const db = makeDb(options)
    const trigger = vi.fn(async (_id: string, _payload: SyncTaskPayload, _key: string) => ({
        id: 'run-1',
    }))
    const run = () =>
        Effect.runPromiseExit(
            startCorosSync(USER.id, {
                createAdminClient: () => db.supabase,
                isEnabled: async () => options.enabled ?? true,
                triggerTask: trigger,
                now: () => NOW,
                log: vi.fn(),
            })
        )
    const payloads = () => db.calls.map(({ payload }) => payload)
    return { db, payloads, run, trigger }
}

describe('startCorosSync', () => {
    it('takes the lease and starts one Trigger.dev run with an idempotency key', async () => {
        const { payloads, run, trigger } = setupStart()
        const startedAt = NOW.toISOString()

        expect(await run()).toMatchObject({ value: { startedAt } })
        expect(trigger).toHaveBeenCalledWith(
            'sync-coros-activities',
            { userId: USER.id, startedAt },
            `coros:${USER.id}:${startedAt}`
        )
        expect(payloads()).toContainEqual({ sync_run_id: 'run-1' })
    })

    it.each([
        [{ connected: false }, 'CorosConnectionNotFoundError'],
        [{ needsReconnect: true }, 'CorosConnectionNotFoundError'],
        [{ leaseTaken: false }, 'CorosSyncInProgressError'],
        [{ enabled: false }, 'CorosConfigurationError'],
    ])('starts nothing with %j', async (options, tag) => {
        const { run, trigger } = setupStart(options)

        expect(failureTag(await run())).toBe(tag)
        expect(trigger).not.toHaveBeenCalled()
    })

    it('marks the sync failed when the run cannot be started', async () => {
        const { payloads, run, trigger } = setupStart()
        trigger.mockRejectedValueOnce(new Error('offline'))

        expect(failureTag(await run())).toBe('CorosSyncEnqueueError')
        expect(payloads().at(-1)).toMatchObject({
            sync_status: 'failed',
            sync_error: ErrorCode.COROS_SYNC_ENQUEUE,
        })
    })
})

describe('finishCorosSyncRun', () => {
    const finish = (outcome: Parameters<typeof finishCorosSyncRun>[1]) => {
        const db = makeDb()
        const result = Effect.runPromise(
            finishCorosSyncRun({ userId: USER.id, startedAt: STARTED_AT }, outcome, {
                createAdminClient: () => db.supabase,
                now: () => NOW,
                log: vi.fn(async () => {}),
            })
        )
        return { db, result }
    }

    it('stores the counts and the time of a finished sync under its lease', async () => {
        const counts = { imported: 2, skipped: 1, remaining: 3, quotaReached: true }
        const { db, result } = finish({ status: 'succeeded', result: counts })
        await result

        expect(db.calls[0]).toMatchObject({
            payload: {
                sync_status: 'succeeded',
                sync_result: counts,
                last_synced_at: NOW.toISOString(),
            },
            filters: [
                ['user_id', USER.id],
                ['sync_started_at', STARTED_AT],
                ['sync_status', 'running'],
            ],
        })
    })

    it('keeps the last successful time when a sync fails', async () => {
        const { db, result } = finish({ status: 'failed', errorCode: 'coros019' })
        await result

        expect(db.calls[0].payload).toEqual({
            sync_status: 'failed',
            sync_finished_at: NOW.toISOString(),
            sync_result: null,
            sync_error: 'coros019',
        })
    })
})

describe('clearCorosActivities', () => {
    const setup = (options: Setup = {}) => {
        const db = makeDb(options)
        const clearActivities = vi.fn((): Effect.Effect<number, ActivityWriteError> =>
            Effect.succeed(4)
        )
        const run = () =>
            Effect.runPromiseExit(
                clearCorosActivities(USER, {
                    createAdminClient: () => db.supabase,
                    clearActivities,
                    now: () => NOW,
                })
            )
        const updates = () =>
            db.calls.flatMap(({ op, payload }) => (op === 'update' ? [payload] : []))
        return { clearActivities, db, run, updates }
    }

    it('resets the checkpoint before deleting and then releases the lease', async () => {
        const { clearActivities, db, run, updates } = setup()

        expect(await run()).toMatchObject({ value: { deleted: 4 } })
        expect(clearActivities).toHaveBeenCalledWith(USER, 'coros')
        expect(updates()).toMatchObject([
            { sync_status: 'running' },
            { synced_through: null, last_synced_at: null },
            { sync_status: 'idle', sync_result: null },
        ])
        expect(db.calls.some(({ table }) => table === 'coros_fit_quotas')).toBe(false)
    })

    it('releases the lease when the delete fails', async () => {
        const { clearActivities, run, updates } = setup()
        clearActivities.mockReturnValueOnce(
            Effect.fail(
                new ActivityWriteError({
                    cause: 'down',
                    error_hash: ErrorCode.TRAINING_SOURCE_ACTIVITIES_DELETE,
                })
            )
        )

        expect(failureTag(await run())).toBe('ActivityWriteError')
        expect(updates().at(-1)).toMatchObject({ sync_status: 'idle' })
    })

    it('deletes nothing while a sync is running', async () => {
        const { clearActivities, run } = setup({ leaseTaken: false })

        expect(failureTag(await run())).toBe('CorosSyncInProgressError')
        expect(clearActivities).not.toHaveBeenCalled()
    })
})

describe('isPermanentCorosSyncError', () => {
    it.each([
        ['CorosSessionExpiredError', true],
        ['CorosApiResponseError', true],
        ['CorosActivityFormatError', true],
        ['CorosToolRefusedError', true],
        ['CorosInvalidFitError', true],
        ['CorosApiRequestError', false],
        ['CorosConnectionWriteError', false],
        ['ActivityWriteError', false],
        ['CorosRateLimitError', true],
    ])('classifies %s', (_tag, permanent) => {
        expect(isPermanentCorosSyncError({ _tag })).toBe(permanent)
    })
})
