// @vitest-environment node
/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import {
    selectTriathlonActivitiesInRange,
    selectRunsInRange,
    selectStrengthWorkoutsInRange,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'

const USER_ID = 'user-1'

// SAFETY: the fake only carries rows through; a jsonb column is not a flat FakeRow value.
const okRows = (rows: unknown[]) => ok(rows as never)

describe('selectRunsInRange', () => {
    it('filters by user, category, deletion and bounds and reads the recent pace histograms apart', async () => {
        const { chains, from, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'r1',
                    local_date: '2026-11-10',
                    distance_m: '10000',
                    moving_time_s: 3000,
                    avg_hr: '152.5',
                    hr_histogram: { v: 1, bins: [[150, 10, 30]] },
                },
                {
                    id: 'r0',
                    local_date: '2026-09-01',
                    distance_m: 5000,
                    moving_time_s: 1500,
                    avg_hr: null,
                    hr_histogram: null,
                },
            ]),
            okRows([{ id: 'r1', pace_histogram: { v: 1, bins: [[250, 10, 40]] } }]),
        ])
        const rows = await Effect.runPromise(
            selectRunsInRange(supabase, USER_ID, '2026-08-21', '2026-11-21', '2026-10-25')
        )

        expect(from).toHaveBeenCalledWith('activities')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'run')
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chains[0]?.gte).toHaveBeenCalledWith('local_date', '2026-08-21')
        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-21')
        expect(chains[0]?.order).toHaveBeenCalledWith('started_at', { ascending: true })
        expect(chains[1]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[1]?.gte).toHaveBeenCalledWith('local_date', '2026-10-25')
        expect(rows).toEqual([
            {
                localDate: '2026-11-10',
                distanceM: 10000,
                movingTimeS: 3000,
                avgHr: 152.5,
                hrHistogram: { v: 1, bins: [[150, 10, 30]] },
                paceHistogram: { v: 1, bins: [[250, 10, 40]] },
            },
            {
                localDate: '2026-09-01',
                distanceM: 5000,
                movingTimeS: 1500,
                avgHr: null,
                hrHistogram: null,
                paceHistogram: null,
            },
        ])
    })

    it('turns a corrupt or missing histogram into null without failing', async () => {
        const base = {
            local_date: '2026-11-10',
            distance_m: 5000,
            moving_time_s: 1500,
            avg_hr: null,
        }
        const { supabase } = makeFakeDb([
            okRows([
                { ...base, id: 'a', hr_histogram: { v: 9, bins: 'nope' } },
                { ...base, id: 'b', hr_histogram: null },
            ]),
            okRows([
                { id: 'a', pace_histogram: { v: 9 } },
                { id: 'b', pace_histogram: null },
            ]),
        ])
        const rows = await Effect.runPromise(selectRunsInRange(supabase, USER_ID, 'a', 'b', 'a'))

        expect(rows.map((row) => row.hrHistogram)).toEqual([null, null])
        expect(rows.map((row) => row.paceHistogram)).toEqual([null, null])
    })

    it('tags thrown, returned and malformed results as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(
                selectRunsInRange(makeFakeDb(queue).supabase, USER_ID, 'a', 'b', 'a')
            )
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

describe('selectTriathlonActivitiesInRange', () => {
    it('filters by user, the three categories, deletion and bounds', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'a1',
                    local_date: '2026-11-10',
                    category: 'ride',
                    distance_m: null,
                    moving_time_s: 5400,
                },
            ]),
        ])
        const rows = await Effect.runPromise(
            selectTriathlonActivitiesInRange(supabase, USER_ID, '2026-08-21', '2026-11-21')
        )

        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.in).toHaveBeenCalledWith('category', ['run', 'ride', 'strength'])
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chains[0]?.gte).toHaveBeenCalledWith('local_date', '2026-08-21')
        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-21')
        expect(rows).toEqual([
            { localDate: '2026-11-10', category: 'ride', distanceM: null, movingTimeS: 5400 },
        ])
    })

    it('tags thrown, returned and malformed results as ActivityQueryError', async () => {
        const run = (queue: Parameters<typeof makeFakeDb>[0]) =>
            Effect.runPromiseExit(
                selectTriathlonActivitiesInRange(makeFakeDb(queue).supabase, USER_ID, 'a', 'b')
            )
        expect(failureTag(await run([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await run([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
        expect(failureTag(await run([okRows([{ nope: 1 }])]))).toBe('ActivityQueryError')
    })
})
