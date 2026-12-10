/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import {
    selectActivityDetail,
    selectStrengthHistoryBefore,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'

type Queue = Parameters<typeof makeFakeDb>[0]

const USER_ID = 'user-1'

const ROW = {
    id: 'a1',
    source: 'zepp',
    category: 'run',
    name: 'Run',
    started_at: '2026-11-18T07:30:00+00:00',
    local_date: '2026-11-18',
    distance_m: 8000,
    moving_time_s: 2400,
    elapsed_time_s: 2500,
    elevation_gain_m: null,
    avg_hr: 140,
    max_hr: 160,
    avg_speed_mps: 3.3,
    calories: null,
    body_weight_kg: null,
    lyfta_total_volume_kg_reps: null,
    perceived_effort: null,
    notes: null,
    run_type: null,
    run_type_manual: false,
}

const SERIES = { v: 1, step_s: 5, points: [[0, 120]] }
const HISTOGRAM = { v: 1, bins: [[150, 60, 200]] }
const TRACK = { v: 1, step_s: 5, points: [[0, 0, 38.71, -9.13, 120, 3.1]] }

const run = (queue: Queue) =>
    Effect.runPromise(selectActivityDetail(makeFakeDb(queue).supabase, USER_ID, 'a1'))

describe('selectActivityDetail', () => {
    it('reads the activity with its heart rate and track in one query of the user row', async () => {
        const { chains, from, supabase } = makeFakeDb([
            ok({ ...ROW, hr_series: SERIES, hr_histogram: HISTOGRAM, track: TRACK }),
        ])

        const detail = await Effect.runPromise(selectActivityDetail(supabase, USER_ID, 'a1'))

        expect(detail?.activity.id).toBe('a1')
        expect(detail?.activity.avgSpeedMps).toBe(3.3)
        expect(detail?.hrSeries).toEqual(SERIES)
        expect(detail?.hrHistogram).toEqual(HISTOGRAM)
        expect(detail?.track).toEqual(TRACK)
        expect(from).toHaveBeenCalledTimes(1)
        const selectCalls: unknown[][] = chains[0]?.select.mock.calls ?? []
        const columns = String(selectCalls[0]?.[0])
        expect(columns).toContain('hr_series')
        expect(columns).toContain('hr_histogram')
        expect(columns).toContain('track')
        expect(chains[0]?.eq).toHaveBeenCalledWith('id', 'a1')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
    })

    it('reads malformed or missing heart rate and track as null without failing the activity', async () => {
        const detail = await run([
            ok({
                ...ROW,
                hr_series: { v: 2, step_s: 5, points: [] },
                hr_histogram: null,
                track: 'broken',
            }),
        ])

        expect(detail?.activity.id).toBe('a1')
        expect(detail?.hrSeries).toBeNull()
        expect(detail?.hrHistogram).toBeNull()
        expect(detail?.track).toBeNull()
    })

    it('returns null for a missing or soft-deleted activity', async () => {
        expect(await run([ok(null)])).toBeNull()
    })

    it('tags thrown, returned and schema errors as ActivityQueryError', async () => {
        const runExit = (queue: Queue) =>
            Effect.runPromiseExit(selectActivityDetail(makeFakeDb(queue).supabase, USER_ID, 'a1'))

        expect(failureTag(await runExit([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await runExit([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
        expect(failureTag(await runExit([ok({ ...ROW, category: 'swim' })]))).toBe(
            'ActivityQueryError'
        )
    })
})

describe('selectStrengthHistoryBefore', () => {
    const STARTED_AT = '2026-11-18T07:30:00+00:00'

    it('reads the earlier workouts of the user with their sets of the current exercises in one query', async () => {
        const { chains, from, supabase } = makeFakeDb([
            ok([
                {
                    id: 'w2',
                    local_date: '2026-11-12',
                    strength_sets: [
                        { exercise: 'Squat', source_exercise_id: '7', reps: 5, load_kg: '100' },
                    ],
                },
                { id: 'w1', local_date: '2026-11-05', strength_sets: [] },
            ]),
        ])

        const result = await Effect.runPromise(
            selectStrengthHistoryBefore(supabase, USER_ID, STARTED_AT, 150, ['7', '9'])
        )

        expect(from).toHaveBeenCalledTimes(1)
        expect(from).toHaveBeenCalledWith('activities')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chains[0]?.eq).toHaveBeenCalledWith('strength_sets.user_id', USER_ID)
        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'strength')
        expect(chains[0]?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chains[0]?.lt).toHaveBeenCalledWith('started_at', STARTED_AT)
        expect(chains[0]?.or).toHaveBeenCalledWith(
            'source_exercise_id.in.(7,9),source_exercise_id.is.null',
            { referencedTable: 'strength_sets' }
        )
        expect(chains[0]?.order).toHaveBeenCalledWith('started_at', { ascending: false })
        expect(chains[0]?.limit).toHaveBeenCalledWith(150)
        expect(result).toEqual({
            history: [
                { activityId: 'w2', localDate: '2026-11-12' },
                { activityId: 'w1', localDate: '2026-11-05' },
            ],
            sets: [
                {
                    activityId: 'w2',
                    exercise: 'Squat',
                    sourceExerciseId: '7',
                    reps: 5,
                    loadKg: 100,
                },
            ],
        })
    })

    it('keeps every set when some current exercise has no id', async () => {
        const { chains, supabase } = makeFakeDb([ok([])])

        const result = await Effect.runPromise(
            selectStrengthHistoryBefore(supabase, USER_ID, STARTED_AT, 150, null)
        )

        expect(chains[0]?.or).not.toHaveBeenCalled()
        expect(result).toEqual({ history: [], sets: [] })
    })

    it('tags thrown, returned and schema errors as ActivityQueryError', async () => {
        const runExit = (queue: Queue) =>
            Effect.runPromiseExit(
                selectStrengthHistoryBefore(
                    makeFakeDb(queue).supabase,
                    USER_ID,
                    STARTED_AT,
                    150,
                    null
                )
            )

        expect(failureTag(await runExit([new Error('x')]))).toBe('ActivityQueryError')
        expect(
            failureTag(await runExit([{ data: null, error: { code: '42501', message: 'denied' } }]))
        ).toBe('ActivityQueryError')
        expect(failureTag(await runExit([ok([{ id: 'w1', local_date: '2026-11-05' }])]))).toBe(
            'ActivityQueryError'
        )
    })
})
