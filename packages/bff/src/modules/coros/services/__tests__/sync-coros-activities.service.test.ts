// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import { DEFAULT_RUN_TYPE_RULES } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    ActivityFileParseError,
    ActivityWriteError,
    CorosInvalidFitError,
    CorosRateLimitError,
    CorosSessionExpiredError,
    CorosToolRefusedError,
} from '@roxcoach/bff/lib/errors'
import { makeFakeAdminDb, ok, type Call } from '@roxcoach/bff/lib/fake-admin-db'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import type { CorosDateRange } from '@roxcoach/bff/modules/coros/services/coros-activities.service'
import { syncCorosActivities } from '@roxcoach/bff/modules/coros/services/sync-coros-activities.service'
import {
    makeCorosApi,
    WIRE_METADATA,
    WIRE_TOKENS,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-api-fixtures'
import {
    connectionRow,
    KEY,
    NOW,
    STARTED_AT,
    USER,
    type Row,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-connection-fixtures'
import type { CorosActivity, CorosFitDownload } from '@roxcoach/bff/modules/coros/types'

type DownloadFailure =
    | CorosInvalidFitError
    | CorosRateLimitError
    | CorosSessionExpiredError
    | CorosToolRefusedError

type Options = {
    row?: Row | null
    activities?: CorosActivity[]
    known?: string[]
    duplicates?: string[]
    quota?: number
    tokenStatus?: number
    leaseLostAfterReads?: number
}

const activity = (id: string, localDate: string): CorosActivity => ({
    id,
    sportType: 100,
    localDate,
    startedAt: null,
    endedAt: null,
})

const minutesBeforeNow = (minutes: number) =>
    new Date(NOW.getTime() - minutes * 60_000).toISOString()

const FIRST = activity('first', '2026-12-01')
const SECOND = activity('second', '2026-12-05')
const THIRD = activity('third', '2026-12-10')
const READY: CorosFitDownload = { status: 'ready', bytes: new Uint8Array([1]) }

const setup = (options: Options = {}) => {
    const row = options.row === undefined ? connectionRow() : options.row
    let reads = 0
    const db = makeFakeAdminDb((call) => {
        if (call.op !== 'select') return ok({ user_id: USER.id })
        reads += 1
        return ok(reads > (options.leaseLostAfterReads ?? Infinity) ? null : row)
    })
    const { api, calls } = makeCorosApi((call) => {
        if (call.url.includes('.well-known')) return Response.json(WIRE_METADATA)
        if (call.url.endsWith('/mcp')) return Response.json({ jsonrpc: '2.0', result: {} })
        return Response.json(
            { ...WIRE_TOKENS, access_token: 'access-2', refresh_token: 'refresh-2' },
            { status: options.tokenStatus ?? 200 }
        )
    })
    const all = options.activities ?? [THIRD, FIRST, SECOND]
    let quota = options.quota ?? 50
    const listActivities = vi.fn((_session: { accessToken: string }, range: CorosDateRange) =>
        Effect.succeed(
            all
                .filter(({ localDate }) => localDate >= range.from && localDate <= range.to)
                .slice(0, 20)
        )
    )
    const downloadFit = vi.fn(
        (
            _session: { accessToken: string },
            _activity: CorosActivity
        ): Effect.Effect<CorosFitDownload, DownloadFailure> => Effect.succeed(READY)
    )
    const importActivity = vi.fn(
        (
            _userId: string,
            _fit: { id: string }
        ): Effect.Effect<{ created: boolean }, ActivityFileParseError | ActivityWriteError> =>
            Effect.succeed({ created: true })
    )
    const reserveDownload = vi.fn(() =>
        Effect.sync(() => {
            quota -= 1
            return quota >= 0
        })
    )
    const log = vi.fn(async (_props: LogProps) => {})
    const run = () =>
        Effect.runPromiseExit(
            syncCorosActivities(USER.id, STARTED_AT, {
                createAdminClient: () => db.supabase,
                encryptionKey: KEY,
                api,
                now: () => NOW,
                createImportContext: () =>
                    Effect.succeed({
                        supabase: db.supabase,
                        timeZone: 'UTC',
                        runTypeRules: DEFAULT_RUN_TYPE_RULES,
                    }),
                listActivities,
                downloadFit,
                findKnownIds: () => Effect.succeed(new Set(options.known)),
                findDuplicateIds: () => Effect.succeed(new Set(options.duplicates)),
                importActivity,
                reserveDownload,
                log,
            })
        )
    const updates = () => db.calls.filter((call: Call) => call.op === 'update')
    const checkpoint = () =>
        updates().flatMap(({ payload }) =>
            JSON.stringify(payload).includes('synced_through') ? [payload] : []
        )
    const importedIds = () => importActivity.mock.calls.map(([, fit]) => fit.id)
    return {
        calls,
        checkpoint,
        db,
        downloadFit,
        importActivity,
        importedIds,
        listActivities,
        log,
        reserveDownload,
        run,
        updates,
    }
}

describe('syncCorosActivities', () => {
    it('imports the last 360 days oldest first and checkpoints today', async () => {
        const sync = setup()

        expect(await sync.run()).toMatchObject({
            value: { imported: 3, skipped: 0, remaining: 0, quotaReached: false },
        })
        expect(sync.importedIds()).toEqual(['first', 'second', 'third'])
        expect(sync.listActivities.mock.calls[0]?.[1]).toEqual({
            from: '2025-12-21',
            to: '2026-12-16',
        })
        expect(sync.checkpoint()).toEqual([{ synced_through: '2026-12-16' }])
        expect(sync.calls[0]?.url).toContain('/mcp')
    })

    it('starts one day before the checkpoint', async () => {
        const sync = setup({ row: connectionRow({ synced_through: '2026-12-10' }) })

        await sync.run()

        expect(sync.listActivities.mock.calls[0]?.[1].from).toBe('2026-12-09')
    })

    it('splits a range that may be truncated, without importing anything twice', async () => {
        const activities = Array.from({ length: 45 }, (_, index) =>
            activity(
                `a${index}`,
                `2026-${index < 25 ? '10' : '11'}-${String((index % 25) + 1).padStart(2, '0')}`
            )
        )
        const sync = setup({ activities })

        expect(await sync.run()).toMatchObject({ value: { imported: 45, remaining: 0 } })
        expect(new Set(sync.importedIds()).size).toBe(45)
        expect(sync.listActivities.mock.calls.length).toBeGreaterThan(1)
    })

    it('fails without a checkpoint when one day may be truncated', async () => {
        const sync = setup({
            activities: Array.from({ length: 20 }, (_, index) =>
                activity(`a${index}`, '2026-12-01')
            ),
        })

        expect(failureTag(await sync.run())).toBe('CorosApiResponseError')
        expect(sync.checkpoint()).toEqual([])
        expect(sync.downloadFit).not.toHaveBeenCalled()
    })

    it('spends no download on imported activities or known duplicates', async () => {
        const sync = setup({ known: ['first'], duplicates: ['second'] })

        expect(await sync.run()).toMatchObject({ value: { imported: 1, skipped: 1 } })
        expect(sync.reserveDownload).toHaveBeenCalledTimes(1)
        expect(sync.importedIds()).toEqual(['third'])
    })

    it('stops at the local quota and keeps the checkpoint at the first activity left', async () => {
        const sync = setup({ quota: 1 })

        expect(await sync.run()).toMatchObject({
            value: { imported: 1, remaining: 2, quotaReached: true },
        })
        expect(sync.downloadFit).toHaveBeenCalledTimes(1)
        expect(sync.checkpoint()).toEqual([{ synced_through: '2026-12-05' }])
    })

    it('ends with a partial result when COROS limits a download', async () => {
        const sync = setup()
        sync.downloadFit.mockReturnValueOnce(Effect.succeed(READY)).mockReturnValueOnce(
            Effect.fail(
                new CorosRateLimitError({
                    cause: '429',
                    error_hash: ErrorCode.COROS_RATE_LIMIT,
                })
            )
        )

        expect(await sync.run()).toMatchObject({
            value: { imported: 1, remaining: 2, quotaReached: true },
        })
        expect(sync.downloadFit).toHaveBeenCalledTimes(2)
    })

    it('leaves an activity in progress for a later sync and imports the others', async () => {
        const sync = setup()
        sync.downloadFit
            .mockReturnValueOnce(Effect.succeed(READY))
            .mockReturnValueOnce(Effect.succeed({ status: 'in-progress' }))

        expect(await sync.run()).toMatchObject({
            value: { imported: 2, remaining: 1, quotaReached: false },
        })
        expect(sync.checkpoint()).toEqual([{ synced_through: '2026-12-05' }])
    })

    it('imports the others, then fails, when one FIT is malformed', async () => {
        const sync = setup()
        sync.importActivity.mockReturnValueOnce(
            Effect.fail(
                new ActivityFileParseError({
                    cause: 'bad',
                    error_hash: ErrorCode.TRAINING_FILE_PARSE,
                })
            )
        )

        expect(failureTag(await sync.run())).toBe('CorosInvalidFitError')
        expect(sync.importedIds()).toEqual(['first', 'second', 'third'])
        expect(sync.checkpoint()).toEqual([{ synced_through: '2026-12-01' }])
    })

    it('leaves the checkpoint alone when a write fails', async () => {
        const sync = setup()
        sync.importActivity
            .mockReturnValueOnce(Effect.succeed({ created: true }))
            .mockReturnValueOnce(
                Effect.fail(
                    new ActivityWriteError({
                        cause: 'down',
                        error_hash: ErrorCode.TRAINING_COROS_ACTIVITY_INSERT,
                    })
                )
            )

        expect(failureTag(await sync.run())).toBe('ActivityWriteError')
        expect(sync.checkpoint()).toEqual([])
    })

    it('counts an activity found to be a duplicate after its download as skipped', async () => {
        const sync = setup({ activities: [FIRST] })
        sync.importActivity.mockReturnValueOnce(Effect.succeed({ created: false }))

        expect(await sync.run()).toMatchObject({ value: { imported: 0, skipped: 1, remaining: 0 } })
    })
})

describe('syncCorosActivities session', () => {
    it('refreshes a token that is about to expire and stores the rotated pair first', async () => {
        const sync = setup({
            row: connectionRow({ access_token_expires_at: '2026-12-16T11:00:00+00:00' }),
        })

        await sync.run()

        const [write] = sync.updates()
        expect(JSON.stringify(write.payload)).toContain('encrypted_refresh_token')
        expect(JSON.stringify(write.payload)).not.toContain('refresh-2')
        expect(write.filters).toContainEqual(['user_id', USER.id])
        expect(write.filters).toContainEqual(['sync_started_at', STARTED_AT])
        expect(sync.listActivities.mock.calls[0]?.[0].accessToken).toBe('access-2')
    })

    it('asks for a new authorization when COROS refuses the refresh', async () => {
        const sync = setup({
            row: connectionRow({ access_token_expires_at: '2026-12-16T11:00:00+00:00' }),
            tokenStatus: 400,
        })

        expect(failureTag(await sync.run())).toBe('CorosSessionExpiredError')
        expect(sync.updates().map(({ payload }) => payload)).toEqual([{ needs_reconnect: true }])
    })

    it('asks for a new authorization when a call finds the token revoked', async () => {
        const sync = setup()
        sync.downloadFit.mockReturnValueOnce(
            Effect.fail(
                new CorosSessionExpiredError({
                    cause: '401',
                    error_hash: ErrorCode.COROS_SESSION_EXPIRED,
                })
            )
        )

        expect(failureTag(await sync.run())).toBe('CorosSessionExpiredError')
        expect(sync.updates().map(({ payload }) => payload)).toEqual([{ needs_reconnect: true }])
    })

    it('does nothing for a run that no longer holds the lease', async () => {
        const sync = setup({ row: connectionRow({ sync_started_at: '2026-12-16T09:59:30+00:00' }) })

        expect(await sync.run()).toMatchObject({ value: { imported: 0 } })
        expect(sync.calls).toHaveLength(0)
        expect(sync.updates()).toHaveLength(0)
    })

    it('stops before the next download when the lease is lost halfway', async () => {
        const sync = setup({ leaseLostAfterReads: 2 })

        await sync.run()

        expect(sync.downloadFit).toHaveBeenCalledTimes(1)
        expect(sync.checkpoint()).toEqual([])
    })

    it('fails when the athlete has no connection', async () => {
        expect(failureTag(await setup({ row: null }).run())).toBe('CorosConnectionNotFoundError')
    })

    it.each([
        ['ended less than two hours ago', '2026-12-15', minutesBeforeNow(119)],
        ['has no end and is of today', '2026-12-16', null],
    ])('spends no download on an activity that %s', async (_case, localDate, endedAt) => {
        const sync = setup({
            activities: [FIRST, { ...activity('recent', localDate), endedAt }],
        })

        expect(await sync.run()).toMatchObject({
            value: { imported: 1, remaining: 1, quotaReached: false },
        })
        expect(sync.reserveDownload).toHaveBeenCalledTimes(1)
        expect(sync.checkpoint()).toEqual([{ synced_through: localDate }])
    })

    it('downloads an activity of today that ended two hours ago', async () => {
        const sync = setup({
            activities: [{ ...activity('done', '2026-12-16'), endedAt: minutesBeforeNow(121) }],
        })

        expect(await sync.run()).toMatchObject({ value: { imported: 1, remaining: 0 } })
    })

    it('imports the others, then fails, when a download is not a FIT', async () => {
        const sync = setup()
        sync.downloadFit.mockReturnValueOnce(
            Effect.fail(
                new CorosInvalidFitError({
                    cause: 'The file has no FIT signature',
                    error_hash: ErrorCode.COROS_INVALID_FIT,
                })
            )
        )

        expect(failureTag(await sync.run())).toBe('CorosInvalidFitError')
        expect(sync.importedIds()).toEqual(['second', 'third'])
        expect(sync.log).toHaveBeenCalledWith(
            expect.objectContaining({
                level: 'error',
                message: 'A COROS FIT file could not be read',
                metadata: { reason: 'The file has no FIT signature' },
            })
        )
    })

    it('warns with the counts when the quota stops the sync', async () => {
        const sync = setup({ quota: 1 })

        await sync.run()

        expect(sync.log.mock.calls).toEqual([
            [
                {
                    level: 'warn',
                    prefix: 'corosSync',
                    message: 'The COROS FIT quota stopped the sync',
                    metadata: { source: 'local', imported: 1, remaining: 2 },
                    userId: USER.id,
                },
            ],
        ])
    })

    it('warns about activities left because they are in progress', async () => {
        const sync = setup({ activities: [FIRST, activity('today', '2026-12-16')] })

        await sync.run()

        expect(sync.log.mock.calls).toEqual([
            [
                {
                    level: 'warn',
                    prefix: 'corosSync',
                    message: 'COROS activities left for a later sync',
                    metadata: { reason: 'in-progress', count: 1 },
                    userId: USER.id,
                },
            ],
        ])
    })

    it('warns with the counts and fails when COROS refuses a download', async () => {
        const sync = setup()
        sync.downloadFit.mockReturnValueOnce(Effect.succeed(READY)).mockReturnValueOnce(
            Effect.fail(
                new CorosToolRefusedError({
                    cause: 'refused',
                    error_hash: ErrorCode.COROS_TOOL_REFUSED,
                })
            )
        )

        expect(failureTag(await sync.run())).toBe('CorosToolRefusedError')
        expect(sync.downloadFit).toHaveBeenCalledTimes(2)
        expect(sync.checkpoint()).toEqual([])
        expect(sync.log).toHaveBeenCalledWith(
            expect.objectContaining({
                level: 'warn',
                message: 'COROS refused a FIT download',
                metadata: { imported: 1, remaining: 2 },
            })
        )
    })

    it('finishes when a log cannot be written', async () => {
        const sync = setup({ quota: 1 })
        sync.log.mockRejectedValue(new Error('down'))

        expect(await sync.run()).toMatchObject({ value: { imported: 1 } })
    })
})
