// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import type { User } from '@supabase/supabase-js'
import { makeFakeDb } from '@/_bff/lib/fake-bd'
import { getActivity } from '@/_bff/modules/training/services/get-activity.service'
import type { ProfileDTO } from '@/_bff/modules/athlete/types'

const { createDBServerClientMock } = vi.hoisted(() => ({ createDBServerClientMock: vi.fn() }))

vi.mock('@/_bff/core/db', () => ({ createDBServerClient: createDBServerClientMock }))

// SAFETY: the services only read `user.id`.
const USER = { id: 'user-1' } as User
const ID = '7a1f0f4e-3b0e-4c53-9a0a-6a3a3d2f9c11'

const DB_ROW = {
    id: ID,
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

const TRACK = {
    v: 1,
    step_s: 5,
    points: [
        [0, 0, 38.71, -9.13, 120, 3.1],
        [5, 15.5, 38.71012, -9.13, 125, 3.2],
    ],
}

const setup = (category: string) => {
    const db = makeFakeDb([
        { data: { ...DB_ROW, category }, error: null },
        { data: [], error: null },
        { data: [], error: null },
        { data: { hr_histogram: { v: 1, bins: [] } }, error: null },
        { data: { track: TRACK }, error: null },
    ])
    createDBServerClientMock.mockResolvedValue(db.supabase)
    const getProfile = vi.fn(() => Effect.succeed(PROFILE))
    return { db, getProfile }
}

const selectedColumns = (db: ReturnType<typeof makeFakeDb>) =>
    db.chains.flatMap((chain) => {
        const calls: unknown[][] = chain.select.mock.calls
        return calls.map((call) => String(call[0]))
    })

describe('getActivity track', () => {
    beforeEach(() => {
        createDBServerClientMock.mockReset()
    })

    it('returns the stored track of a run', async () => {
        const { db, getProfile } = setup('run')

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.track).toEqual({ stepS: 5, points: TRACK.points })
        expect(selectedColumns(db)).toContain('track')
        expect(db.chains.at(-1)?.eq).toHaveBeenCalledWith('user_id', 'user-1')
    })

    it('returns the stored track and the zones of a ride', async () => {
        const { db, getProfile } = setup('ride')

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.track).toEqual({ stepS: 5, points: TRACK.points })
        expect(result?.hrHistogram).toEqual({ v: 1, bins: [] })
        expect(selectedColumns(db)).toContain('hr_histogram')
    })

    it('never reads the track of an activity that is not a run', async () => {
        const { db, getProfile } = setup('other')

        const result = await Effect.runPromise(getActivity(USER, ID, {}, { getProfile }))

        expect(result?.track).toBeNull()
        expect(selectedColumns(db)).not.toContain('track')
    })

    it('never reads the track when withHeartRate is false', async () => {
        const { db, getProfile } = setup('run')

        const result = await Effect.runPromise(
            getActivity(USER, ID, { withHeartRate: false }, { getProfile })
        )

        expect(result?.track).toBeNull()
        expect(selectedColumns(db)).not.toContain('track')
    })
})
