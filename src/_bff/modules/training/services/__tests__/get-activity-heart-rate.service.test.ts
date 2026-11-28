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

const HISTOGRAM = { v: 1, bins: [[150, 60, 200]] }

const setupRun = (histogram: typeof HISTOGRAM | null) => {
    const db = makeFakeDb([
        { data: { ...DB_ROW, category: 'run' }, error: null },
        { data: [], error: null },
        { data: [], error: null },
        { data: { hr_histogram: histogram }, error: null },
    ])
    createDBServerClientMock.mockResolvedValue(db.supabase)
    const getProfile = vi.fn(() => Effect.succeed(PROFILE))
    return { db, getProfile }
}

describe('getActivity run heart rate', () => {
    beforeEach(() => {
        createDBServerClientMock.mockReset()
    })

    it('returns the histogram and zone bounds for a run', async () => {
        const { db, getProfile } = setupRun(HISTOGRAM)

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrHistogram).toEqual(HISTOGRAM)
        expect(result?.hrSeries).toBeNull()
        expect(result?.hrZoneBounds).toEqual(zoneBoundsBpm({ maxHr: 190, restingHr: 50 }))
        expect(db.chains[3]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
    })

    it('does not read the profile for a histogram without bins', async () => {
        const { getProfile } = setupRun({ v: 1, bins: [] })

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrHistogram).toEqual({ v: 1, bins: [] })
        expect(result?.hrZoneBounds).toBeNull()
        expect(getProfile).not.toHaveBeenCalled()
    })

    it('returns a null histogram when none is stored', async () => {
        const { getProfile } = setupRun(null)

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrHistogram).toBeNull()
        expect(result?.hrZoneBounds).toBeNull()
    })

    it('reads neither the histogram nor the profile when withHeartRate is false', async () => {
        const { db, getProfile } = setupRun(HISTOGRAM)

        const result = await Effect.runPromise(
            getActivity(USER, ID, { withHeartRate: false }, { getProfile })
        )

        expect(result?.hrHistogram).toBeNull()
        expect(db.from).toHaveBeenCalledTimes(3)
        expect(getProfile).not.toHaveBeenCalled()
    })
})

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
        expect(result?.hrHistogram).toBeNull()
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

    it('returns nulls for a hyrox activity without reading heart rate or the profile', async () => {
        const { db, getProfile } = setup('hyrox', SERIES)

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.hrSeries).toBeNull()
        expect(result?.hrHistogram).toBeNull()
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
