// @vitest-environment node
/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import {
    selectFirstActivityDate,
    selectRidesInRange,
    selectRunsInRange,
    selectStrengthWorkoutsInRange,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'

const USER_ID = 'user-1'

// SAFETY: the fake only carries rows through; a jsonb column is not a flat FakeRow value.
const okRows = (rows: unknown[]) => ok(rows as never)

describe('selectFirstActivityDate', () => {
    it('reads the oldest run of the user that is not deleted', async () => {
        const { chains, from, supabase } = makeFakeDb([ok({ local_date: '2026-03-02' })])
        const date = await Effect.runPromise(selectFirstActivityDate(supabase, USER_ID, 'run'))

        expect(from).toHaveBeenCalledWith('activities')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'run')
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chains[0]?.order).toHaveBeenCalledWith('local_date', { ascending: true })
        expect(chains[0]?.limit).toHaveBeenCalledWith(1)
        expect(date).toBe('2026-03-02')
    })

    it('reads the oldest ride for a ride', async () => {
        const { chains, supabase } = makeFakeDb([ok({ local_date: '2026-05-04' })])
        await Effect.runPromise(selectFirstActivityDate(supabase, USER_ID, 'ride'))

        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'ride')
    })

    it('is null without runs', async () => {
        const { supabase } = makeFakeDb([ok(null)])

        expect(
            await Effect.runPromise(selectFirstActivityDate(supabase, USER_ID, 'run'))
        ).toBeNull()
    })

    it('tags thrown, returned and malformed results as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(
                selectFirstActivityDate(makeFakeDb(queue).supabase, USER_ID, 'run')
            )

        expect(failureTag(await run([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
        expect(failureTag(await run([ok({ local_date: 1 })]))).toBe('ActivityQueryError')
    })
})

describe('selectRunsInRange', () => {
    it('filters by user, category, deletion and bounds', async () => {
        const { chains, from, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'r1',
                    local_date: '2026-11-10',
                    distance_m: '10000',
                    moving_time_s: 3000,
                    avg_hr: '152.5',
                    hr_histogram: { v: 1, bins: [[150, 10, 30]] },
                    run_type: 'chill',
                },
                {
                    id: 'r0',
                    local_date: '2026-09-01',
                    distance_m: 5000,
                    moving_time_s: 1500,
                    avg_hr: null,
                    hr_histogram: null,
                    run_type: 'chill',
                },
            ]),
        ])
        const rows = await Effect.runPromise(
            selectRunsInRange(supabase, USER_ID, '2026-08-21', '2026-11-21')
        )

        expect(from).toHaveBeenCalledWith('activities')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'run')
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chains[0]?.gte).toHaveBeenCalledWith('local_date', '2026-08-21')
        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-21')
        expect(chains[0]?.order).toHaveBeenCalledWith('started_at', { ascending: true })
        expect(rows).toEqual([
            {
                localDate: '2026-11-10',
                distanceM: 10000,
                movingTimeS: 3000,
                avgHr: 152.5,
                hrHistogram: { v: 1, bins: [[150, 10, 30]] },
                runType: 'chill',
            },
            {
                localDate: '2026-09-01',
                distanceM: 5000,
                movingTimeS: 1500,
                avgHr: null,
                hrHistogram: null,
                runType: 'chill',
            },
        ])
    })

    it('turns a corrupt or missing histogram into null without failing', async () => {
        const base = {
            local_date: '2026-11-10',
            distance_m: 5000,
            moving_time_s: 1500,
            avg_hr: null,
            run_type: null,
        }
        const { supabase } = makeFakeDb([
            okRows([
                { ...base, id: 'a', hr_histogram: { v: 9, bins: 'nope' } },
                { ...base, id: 'b', hr_histogram: null },
            ]),
        ])
        const rows = await Effect.runPromise(selectRunsInRange(supabase, USER_ID, 'a', 'b'))

        expect(rows.map((row) => row.hrHistogram)).toEqual([null, null])
    })

    it('tags thrown, returned and malformed results as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(selectRunsInRange(makeFakeDb(queue).supabase, USER_ID, 'a', 'b'))
        expect(failureTag(await run([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
        expect(failureTag(await run([okRows([{ id: 1 }]), okRows([])]))).toBe('ActivityQueryError')
    })
})

describe('selectStrengthWorkoutsInRange', () => {
    it('filters by user, strength category, deletion and bounds', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([{ id: 'w1', local_date: '2026-11-10', strength_sets: [] }]),
        ])
        const rows = await Effect.runPromise(
            selectStrengthWorkoutsInRange(supabase, USER_ID, '2026-08-21', '2026-11-21')
        )

        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'strength')
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chains[0]?.gte).toHaveBeenCalledWith('local_date', '2026-08-21')
        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-21')
        expect(chains[0]?.order).toHaveBeenCalledWith('started_at', { ascending: true })
        expect(chains[0]?.eq).toHaveBeenCalledWith('strength_sets.user_id', USER_ID)
        expect(rows).toEqual([{ activityId: 'w1', localDate: '2026-11-10', sets: [] }])
    })

    it('tags thrown, returned and malformed results as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(
                selectStrengthWorkoutsInRange(makeFakeDb(queue).supabase, USER_ID, 'a', 'b')
            )
        expect(failureTag(await run([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
        expect(failureTag(await run([okRows([{ nope: 1 }])]))).toBe('ActivityQueryError')
    })
})

describe('selectRidesInRange', () => {
    it('reads only the rides of the user, not deleted and inside the bounds', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([
                {
                    local_date: '2026-11-10',
                    distance_m: null,
                    moving_time_s: 5400,
                    avg_hr: '131.5',
                },
            ]),
        ])
        const rows = await Effect.runPromise(
            selectRidesInRange(supabase, USER_ID, '2026-08-21', '2026-11-21')
        )

        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'ride')
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chains[0]?.gte).toHaveBeenCalledWith('local_date', '2026-08-21')
        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-21')
        expect(rows).toEqual([
            { localDate: '2026-11-10', distanceM: null, movingTimeS: 5400, avgHr: 131.5 },
        ])
    })

    it('tags thrown, returned and malformed results as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(selectRidesInRange(makeFakeDb(queue).supabase, USER_ID, 'a', 'b'))
        expect(failureTag(await run([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
        expect(failureTag(await run([okRows([{ nope: 1 }])]))).toBe('ActivityQueryError')
    })
})
