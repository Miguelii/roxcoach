// @vitest-environment node
/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import type { User } from '@supabase/supabase-js'
import { failureTag } from '@/_bff/lib/tests-utils'
import { makeFakeDb } from '@/_bff/lib/fake-bd'
import { zoneBoundsBpm } from '@/_bff/core/constants/hr-zones.constants'
import { ErrorCode } from '@/_bff/lib/error-codes'
import { ProfileQueryError } from '@/_bff/lib/errors'
import { getActivity } from '@/_bff/modules/training/services/get-activity.service'
import type { ProfileDTO } from '@/_bff/modules/athlete/types'

const { createDBServerClientMock } = vi.hoisted(() => ({ createDBServerClientMock: vi.fn() }))

vi.mock('@/_bff/core/db', () => ({ createDBServerClient: createDBServerClientMock }))

// SAFETY: the services only read `user.id`.
const USER = { id: 'user-1' } as User
const ID = '7a1f0f4e-3b0e-4c53-9a0a-6a3a3d2f9c11'

const DB_ROW = {
    id: ID,
    source: 'manual',
    category: 'hyrox',
    name: 'Hyrox session',
    started_at: '2026-11-18T07:30:00+00:00',
    local_date: '2026-11-18',
    distance_m: 8000,
    moving_time_s: 4000,
    elapsed_time_s: 4100,
    elevation_gain_m: null,
    avg_hr: null,
    max_hr: null,
    avg_speed_mps: null,
    calories: null,
    body_weight_kg: null,
    lyfta_total_volume_kg_reps: null,
    perceived_effort: null,
    notes: null,
    run_type: null,
    run_type_manual: false,
}

const DB_LAP = {
    lap_index: 1,
    name: 'Lap 1',
    distance_m: 1000,
    elapsed_time_s: 300,
    moving_time_s: 295,
    avg_hr: null,
    avg_speed_mps: null,
    station: 'ski_erg',
}

const DB_STRENGTH_SET = {
    exercise: 'Bench Press',
    exercise_index: 1,
    exercise_image_url: 'https://lyfta.app/images/exercises/00251101.png',
    source_exercise_id: '501',
    set_index: 1,
    reps: 5,
    load_kg: 80,
    rir: 2,
    rpe: null,
}

const PROFILE: ProfileDTO = {
    displayName: 'A',
    timezone: 'Europe/Lisbon',
    maxHr: 190,
    restingHr: 50,
    hyroxDivision: null,
    weeklyHoursCap: null,
    notes: null,
    dashboardMode: 'run',
}

const SERIES = {
    v: 1,
    step_s: 5,
    points: [
        [0, 120],
        [5, 150],
    ],
}

describe('getActivity heart rate', () => {
    beforeEach(() => {
        createDBServerClientMock.mockReset()
    })

    const setup = (
        category: string,
        series: typeof SERIES | null,
        profile: ProfileDTO = PROFILE
    ) => {
        const db = makeFakeDb([
            { data: { ...DB_ROW, category }, error: null },
            { data: [], error: null },
            { data: [], error: null },
            { data: { hr_series: series }, error: null },
        ])
        createDBServerClientMock.mockResolvedValue(db.supabase)
        const getProfile = vi.fn(() => Effect.succeed(profile))
        return { db, getProfile }
    }

    it('returns the series and zone bounds for an other activity', async () => {
        const { db, getProfile } = setup('other', SERIES)

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrSeries).toEqual({ stepS: 5, points: SERIES.points })
        expect(result?.hrZoneBounds).toEqual(zoneBoundsBpm({ maxHr: 190, restingHr: 50 }))
        expect(db.chains[3]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(db.chains[3]?.eq).toHaveBeenCalledWith('id', ID)
    })

    it('returns null bounds when the profile lacks heart rates', async () => {
        const { getProfile } = setup('other', SERIES, { ...PROFILE, maxHr: null })

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrSeries?.points).toHaveLength(2)
        expect(result?.hrZoneBounds).toBeNull()
    })

    it('does not read the profile for an empty series', async () => {
        const { getProfile } = setup('other', { v: 1, step_s: 5, points: [] })

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrSeries?.points).toEqual([])
        expect(result?.hrZoneBounds).toBeNull()
        expect(getProfile).not.toHaveBeenCalled()
    })

    it('returns a null series when none is stored', async () => {
        const { getProfile } = setup('other', null)

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrSeries).toBeNull()
        expect(result?.hrZoneBounds).toBeNull()
    })

    it('returns nulls for a run without reading the series or the profile', async () => {
        const { db, getProfile } = setup('run', SERIES)

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrSeries).toBeNull()
        expect(result?.hrZoneBounds).toBeNull()
        expect(db.from).toHaveBeenCalledTimes(3)
        expect(getProfile).not.toHaveBeenCalled()
    })

    it('skips heart rate when withHeartRate is false', async () => {
        const { db, getProfile } = setup('other', SERIES)

        const result = await Effect.runPromise(
            getActivity(USER, ID, { withHeartRate: false }, { getProfile })
        )

        expect(result?.hrSeries).toBeNull()
        expect(result?.hrZoneBounds).toBeNull()
        expect(db.from).toHaveBeenCalledTimes(3)
        expect(getProfile).not.toHaveBeenCalled()
    })

    it('fails with ProfileQueryError when the profile read fails', async () => {
        setup('other', SERIES)
        const getProfile = () =>
            Effect.fail(
                new ProfileQueryError({ cause: 'x', error_hash: ErrorCode.ATHLETE_PROFILE_SELECT })
            )

        const exit = await Effect.runPromiseExit(getActivity(USER, ID, {}, { getProfile }))

        expect(failureTag(exit)).toBe('ProfileQueryError')
    })

    it('fails with ActivityQueryError when the series read fails', async () => {
        const db = makeFakeDb([
            { data: { ...DB_ROW, category: 'other' }, error: null },
            { data: [], error: null },
            { data: [], error: null },
            new Error('boom'),
        ])
        createDBServerClientMock.mockResolvedValue(db.supabase)

        const exit = await Effect.runPromiseExit(
            getActivity(USER, ID, {}, { getProfile: () => Effect.succeed(PROFILE) })
        )

        expect(failureTag(exit)).toBe('ActivityQueryError')
    })
})

describe('getActivity', () => {
    beforeEach(() => {
        createDBServerClientMock.mockReset()
    })

    it('returns the activity with its laps, read as the signed-in user', async () => {
        const { chains, from, supabase } = makeFakeDb([
            { data: DB_ROW, error: null },
            { data: [DB_LAP], error: null },
            { data: [DB_STRENGTH_SET], error: null },
        ])
        createDBServerClientMock.mockResolvedValue(supabase)

        const result = await Effect.runPromise(getActivity(USER, ID))

        expect(result?.activity.id).toBe(ID)
        expect(result?.laps).toHaveLength(1)
        expect(result?.laps[0]?.station).toBe('ski_erg')
        expect(result?.strengthSets).toEqual([
            {
                exercise: 'Bench Press',
                exerciseIndex: 1,
                exerciseImageUrl: 'https://lyfta.app/images/exercises/00251101.png',
                sourceExerciseId: '501',
                setIndex: 1,
                reps: 5,
                loadKg: 80,
                rir: 2,
                rpe: null,
                lyftaRecords: [],
            },
        ])
        expect(from.mock.calls.map(([table]) => table)).toEqual([
            'activities',
            'activity_laps',
            'strength_sets',
        ])
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(chains[1]?.eq).toHaveBeenCalledWith('activity_id', ID)
        expect(chains[2]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(chains[2]?.eq).toHaveBeenCalledWith('activity_id', ID)
    })

    it('compares a strength workout with the earlier ones of the same athlete', async () => {
        const { chains, from, supabase } = makeFakeDb([
            { data: { ...DB_ROW, category: 'strength' }, error: null },
            { data: [], error: null },
            { data: [DB_STRENGTH_SET], error: null },
            { data: [{ id: 'earlier', local_date: '2026-11-09' }], error: null },
            {
                data: [
                    {
                        activity_id: 'earlier',
                        exercise: 'Bench Press',
                        exercise_image_url: null,
                        source_exercise_id: '501',
                        reps: 5,
                        load_kg: 75,
                    },
                ],
                error: null,
            },
        ])
        createDBServerClientMock.mockResolvedValue(supabase)

        const result = await Effect.runPromise(getActivity(USER, ID))

        expect(result?.strengthComparisons).toEqual([
            {
                key: '501',
                previous: { localDate: '2026-11-09', topSetKg: 75, topSetReps: 5, volumeKg: 375 },
                bestPriorTopSetKg: 75,
                bestPriorE1rmKg: 87.5,
                bestPriorVolumeKg: 375,
            },
        ])
        expect(from.mock.calls.map(([table]) => table)).toEqual([
            'activities',
            'activity_laps',
            'strength_sets',
            'activities',
            'strength_sets',
        ])
        expect(chains[3]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(chains[3]?.lt).toHaveBeenCalledWith('started_at', '2026-11-18T07:30:00+00:00')
    })

    it('skips the comparison for a non-strength activity', async () => {
        const { from, supabase } = makeFakeDb([
            { data: DB_ROW, error: null },
            { data: [], error: null },
            { data: [DB_STRENGTH_SET], error: null },
        ])
        createDBServerClientMock.mockResolvedValue(supabase)

        const result = await Effect.runPromise(getActivity(USER, ID))

        expect(result?.strengthComparisons).toEqual([])
        expect(from).toHaveBeenCalledTimes(3)
    })

    // Laps and sets are read alongside the activity, not after it, so a miss still issues all three.
    it('returns null for a missing (or soft-deleted) id without the strength comparison', async () => {
        const { from, supabase } = makeFakeDb([
            { data: null, error: null },
            { data: [], error: null },
            { data: [DB_STRENGTH_SET], error: null },
        ])
        createDBServerClientMock.mockResolvedValue(supabase)

        const result = await Effect.runPromise(getActivity(USER, ID))

        expect(result).toBeNull()
        expect(from.mock.calls.map(([table]) => table)).toEqual([
            'activities',
            'activity_laps',
            'strength_sets',
        ])
    })

    it('fails with CreateSbClientError when the client cannot be created', async () => {
        createDBServerClientMock.mockRejectedValue(new Error('no cookies'))

        const exit = await Effect.runPromiseExit(getActivity(USER, ID))

        expect(failureTag(exit)).toBe('CreateSbClientError')
    })

    it('fails with ActivityQueryError when the activity or the laps read fails', async () => {
        const activityFails = makeFakeDb([new Error('boom')])
        createDBServerClientMock.mockResolvedValue(activityFails.supabase)
        const first = await Effect.runPromiseExit(getActivity(USER, ID))

        const lapsFail = makeFakeDb([{ data: DB_ROW, error: null }, new Error('boom')])
        createDBServerClientMock.mockResolvedValue(lapsFail.supabase)
        const second = await Effect.runPromiseExit(getActivity(USER, ID))

        const setsFail = makeFakeDb([
            { data: DB_ROW, error: null },
            { data: [DB_LAP], error: null },
            new Error('boom'),
        ])
        createDBServerClientMock.mockResolvedValue(setsFail.supabase)
        const third = await Effect.runPromiseExit(getActivity(USER, ID))

        expect(failureTag(first)).toBe('ActivityQueryError')
        expect(failureTag(second)).toBe('ActivityQueryError')
        expect(failureTag(third)).toBe('ActivityQueryError')
    })
})
