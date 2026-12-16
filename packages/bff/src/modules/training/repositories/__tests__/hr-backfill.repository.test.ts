/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import {
    selectBackfillTargets,
    updateHistograms,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import { getActivityFile } from '@roxcoach/bff/modules/training/repositories/activity-files-storage.repository'
import type {
    BestEfforts,
    HrHistogram,
    HrSeries,
    PaceHistogram,
    Track,
} from '@roxcoach/bff/modules/training/types/progress'
import type { StorageReadClient } from '@roxcoach/bff/modules/training/types'

const USER_ID = 'user-1'

// SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
const okRows = (rows: unknown[]) => ok(rows as never)
const HR: HrHistogram = { v: 1, bins: [[150, 10, 30]] }
const PACE: PaceHistogram = { v: 1, bins: [[250, 10, 40]] }
const SERIES: HrSeries = { v: 1, step_s: 5, points: [[0, 150]] }
const TRACK: Track = { v: 1, step_s: 5, points: [[0, 0, 38.7, -9.1, 150, 2.5]] }
const BEST_EFFORTS: BestEfforts = { v: 1, efforts: { '5k': { time_s: 1200, start_s: 30 } } }
const HISTOGRAMS = {
    hrHistogram: HR,
    paceHistogram: PACE,
    hrSeries: SERIES,
    track: TRACK,
    bestEfforts: BEST_EFFORTS,
    category: null,
}
const STORED = {
    hr_histogram: HR,
    pace_histogram: PACE,
    hr_series: SERIES,
    track: TRACK,
    best_efforts: BEST_EFFORTS,
}

describe('selectBackfillTargets', () => {
    it('selects the user rows missing a histogram or the series that have a parsed file', async () => {
        const { chains, from, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'a1',
                    category: 'run',
                    ...STORED,
                    sport_type: null,
                    hr_histogram: null,
                    activity_files: [{ storage_path: 'user-1/f1.fit' }],
                },
                {
                    id: 'a2',
                    category: 'run',
                    ...STORED,
                    sport_type: null,
                    hr_series: null,
                    track: null,
                    activity_files: [{ storage_path: 'user-1/f2.tcx' }],
                },
                {
                    id: 'a3',
                    category: 'other',
                    ...STORED,
                    sport_type: null,
                    hr_series: null,
                    track: null,
                    activity_files: [{ storage_path: 'user-1/f3.fit' }],
                },
                {
                    id: 'a4',
                    category: 'ride',
                    ...STORED,
                    sport_type: null,
                    track: null,
                    activity_files: [{ storage_path: 'user-1/f4.fit' }],
                },
                {
                    id: 'a5',
                    category: 'other',
                    ...STORED,
                    sport_type: 'Biking',
                    track: null,
                    activity_files: [{ storage_path: 'user-1/f5.tcx' }],
                },
            ]),
        ])
        const targets = await Effect.runPromise(selectBackfillTargets(supabase, USER_ID))

        expect(from).toHaveBeenCalledWith('activities')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.or).toHaveBeenCalledWith(
            'hr_histogram.is.null,pace_histogram.is.null,hr_series.is.null,and(category.in.(run,ride),track.is.null),and(category.eq.other,track.is.null,or(sport_type.ilike.cycling,sport_type.ilike.biking,sport_type.ilike.ride,sport_type.ilike.road_biking))'
        )
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chains[0]?.eq).toHaveBeenCalledWith('activity_files.status', 'parsed')
        expect(targets).toEqual([
            {
                activityId: 'a1',
                category: 'run',
                storagePath: 'user-1/f1.fit',
                missing: {
                    hrHistogram: true,
                    paceHistogram: false,
                    hrSeries: false,
                    track: false,
                    category: false,
                },
            },
            {
                activityId: 'a2',
                category: 'run',
                storagePath: 'user-1/f2.tcx',
                missing: {
                    hrHistogram: false,
                    paceHistogram: false,
                    hrSeries: true,
                    track: true,
                    category: false,
                },
            },
            {
                activityId: 'a3',
                category: 'other',
                storagePath: 'user-1/f3.fit',
                missing: {
                    hrHistogram: false,
                    paceHistogram: false,
                    hrSeries: true,
                    track: false,
                    category: false,
                },
            },
            {
                activityId: 'a4',
                category: 'ride',
                storagePath: 'user-1/f4.fit',
                missing: {
                    hrHistogram: false,
                    paceHistogram: false,
                    hrSeries: false,
                    track: true,
                    category: false,
                },
            },
            {
                activityId: 'a5',
                category: 'other',
                storagePath: 'user-1/f5.tcx',
                missing: {
                    hrHistogram: false,
                    paceHistogram: false,
                    hrSeries: false,
                    track: true,
                    category: true,
                },
            },
        ])
    })

    it('tags thrown, returned and malformed results as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(selectBackfillTargets(makeFakeDb(queue).supabase, USER_ID))
        expect(failureTag(await run([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
        expect(failureTag(await run([okRows([{ nope: 1 }])]))).toBe('ActivityQueryError')
    })
})

describe('updateHistograms', () => {
    it('updates the histograms and the series of the user row', async () => {
        const { chains, from, supabase } = makeFakeDb([ok()])
        await Effect.runPromise(updateHistograms(supabase, USER_ID, 'a1', HISTOGRAMS))

        expect(from).toHaveBeenCalledWith('activities')
        expect(chains[0]?.update).toHaveBeenCalledWith(STORED)
        expect(chains[0]?.eq).toHaveBeenCalledWith('id', 'a1')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
    })

    it('leaves out the values passed as null', async () => {
        const { chains, supabase } = makeFakeDb([ok()])
        await Effect.runPromise(
            updateHistograms(supabase, USER_ID, 'a1', {
                hrHistogram: null,
                paceHistogram: null,
                hrSeries: SERIES,
                track: null,
                bestEfforts: null,
                category: null,
            })
        )

        expect(chains[0]?.update).toHaveBeenCalledWith({ hr_series: SERIES })
    })

    it('writes the ride category with the track', async () => {
        const { chains, supabase } = makeFakeDb([ok()])
        await Effect.runPromise(
            updateHistograms(supabase, USER_ID, 'a1', {
                hrHistogram: null,
                paceHistogram: null,
                hrSeries: null,
                track: TRACK,
                bestEfforts: null,
                category: 'ride',
            })
        )

        expect(chains[0]?.update).toHaveBeenCalledWith({ category: 'ride', track: TRACK })
    })

    it('tags thrown and returned errors as ActivityWriteError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(
                updateHistograms(makeFakeDb(queue).supabase, USER_ID, 'a1', HISTOGRAMS)
            )
        expect(failureTag(await run([new Error('x')]))).toBe('ActivityWriteError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityWriteError')
    })
})

const makeReadStorage = (
    result: { data: Blob | null; error: { message: string } | null } | Error
) => {
    const download = vi.fn(() =>
        result instanceof Error ? Promise.reject(result) : Promise.resolve(result)
    )
    const from = vi.fn(() => ({ download }))
    const client: StorageReadClient = { storage: { from } }
    return { client, from, download }
}

describe('getActivityFile', () => {
    it('downloads the object from the activity-files bucket as bytes', async () => {
        const { client, from, download } = makeReadStorage({
            data: new Blob([new Uint8Array([1, 2, 3])]),
            error: null,
        })
        const bytes = await Effect.runPromise(getActivityFile(client, 'user-1/f.fit'))

        expect(from).toHaveBeenCalledWith('activity-files')
        expect(download).toHaveBeenCalledWith('user-1/f.fit')
        expect(Array.from(bytes)).toEqual([1, 2, 3])
    })

    it('tags thrown errors, returned errors and a missing body', async () => {
        const run = (c: StorageReadClient) => Effect.runPromiseExit(getActivityFile(c, 'p'))
        expect(failureTag(await run(makeReadStorage(new Error('x')).client))).toBe(
            'ActivityFileStorageError'
        )
        expect(
            failureTag(await run(makeReadStorage({ data: null, error: { message: 'bad' } }).client))
        ).toBe('ActivityFileStorageError')
        expect(failureTag(await run(makeReadStorage({ data: null, error: null }).client))).toBe(
            'ActivityFileStorageError'
        )
    })
})
