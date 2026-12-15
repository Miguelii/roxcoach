// @vitest-environment node
/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import type { User } from '@supabase/supabase-js'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { getTriathlonProgress } from '@roxcoach/bff/modules/training/services/get-triathlon-progress.service'
import { getPersonalBests } from '@roxcoach/bff/modules/training/services/get-personal-bests.service'
import { getRunProgress } from '@roxcoach/bff/modules/training/services/get-run-progress.service'
import { getStrengthProgress } from '@roxcoach/bff/modules/training/services/get-strength-progress.service'
import type { RaceDTO, RaceFilter } from '@roxcoach/bff/modules/races/types'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'

// SAFETY: the services only read `user.id`.
const USER = { id: 'user-1' } as User

// SAFETY: the fake only carries rows through; a jsonb column is not a flat FakeRow value.
const okRows = (rows: unknown[]) => ok(rows as never)

const PROFILE: ProfileDTO = {
    displayName: 'A',
    timezone: 'Europe/Lisbon',
    maxHr: 190,
    restingHr: 50,
    hyroxDivision: null,
    weeklyHoursCap: null,
    notes: null,
    dashboardMode: 'triathlon',
}

// SAFETY: only the fields pickGoalRace and buildGoal read are set.
const RACE = {
    id: 'race-1',
    name: '10K',
    raceType: 'running',
    raceDate: '2026-12-01',
    distanceM: 10000,
    targetTimeS: 3000,
    priority: 'A',
    status: 'upcoming',
} as RaceDTO

const runDeps = (
    supabase: ReturnType<typeof makeFakeDb>['supabase'],
    overrides: { profile?: ProfileDTO; races?: RaceDTO[]; timezone?: string } = {}
) => {
    const filters: RaceFilter[] = []
    return {
        filters,
        deps: {
            createClient: () => Effect.succeed(supabase),
            getProfile: () =>
                Effect.succeed({
                    ...(overrides.profile ?? PROFILE),
                    timezone: overrides.timezone ?? overrides.profile?.timezone ?? 'Europe/Lisbon',
                }),
            listRaces: (_user: User, filter: RaceFilter) => {
                filters.push(filter)
                return Effect.succeed(overrides.races ?? [])
            },
            now: () => new Date('2026-11-21T12:00:00Z'),
        },
    }
}

describe('getRunProgress', () => {
    it('bounds the query by the range in the athlete timezone and builds zones and goal', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'r1',
                    local_date: '2026-11-10',
                    distance_m: 10000,
                    moving_time_s: 3000,
                    avg_hr: 150,
                    hr_histogram: { v: 1, bins: [[150, 600, 2000]] },
                },
            ]),
            okRows([{ id: 'r1', pace_histogram: { v: 1, bins: [[300, 600, 2000]] } }]),
        ])
        const { deps, filters } = runDeps(supabase, { races: [RACE], timezone: 'Pacific/Auckland' })
        const dto = await Effect.runPromise(getRunProgress(USER, '3m', deps))

        // 2026-11-21T12:00Z is already 2026-11-22 in Auckland.
        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-22')
        expect(chains[0]?.gte).toHaveBeenCalledWith('local_date', expect.any(String))
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        // The pace histograms are read apart, for the 28 days of the readiness window only.
        expect(chains[1]?.gte).toHaveBeenCalledWith('local_date', '2026-10-26')
        expect(filters).toEqual([{ status: ['upcoming'] }])
        expect(dto.range).toBe('3m')
        expect(dto.zoneBounds).not.toBeNull()
        expect(dto.goal?.raceId).toBe('race-1')
        expect(dto.kpis.runs).toBe(1)
    })

    it('builds the readiness for an upcoming Hyrox race and survives a corrupt pace histogram', async () => {
        const { supabase } = makeFakeDb([
            okRows([
                {
                    id: 'r1',
                    local_date: '2026-11-10',
                    distance_m: 10000,
                    moving_time_s: 3000,
                    avg_hr: 150,
                    hr_histogram: null,
                },
            ]),
            okRows([{ id: 'r1', pace_histogram: { v: 9, bins: 'nope' } }]),
        ])
        const hyrox = { ...RACE, id: 'hyrox-1', raceType: 'hyrox' as const, distanceM: null }
        const { deps } = runDeps(supabase, { races: [hyrox] })
        const dto = await Effect.runPromise(getRunProgress(USER, '3m', deps))

        expect(dto.readiness?.race.raceId).toBe('hyrox-1')
        expect(dto.readiness?.pace.state).toBe('no_data')
        expect(dto.goal).toBeNull()
    })

    it('has no zone bounds when the heart rates are missing or inverted', async () => {
        const missing = makeFakeDb([okRows([])])
        const a = await Effect.runPromise(
            getRunProgress(
                USER,
                '3m',
                runDeps(missing.supabase, { profile: { ...PROFILE, maxHr: null } }).deps
            )
        )
        const inverted = makeFakeDb([okRows([])])
        const b = await Effect.runPromise(
            getRunProgress(
                USER,
                '3m',
                runDeps(inverted.supabase, { profile: { ...PROFILE, maxHr: 50, restingHr: 190 } })
                    .deps
            )
        )

        expect(a.zoneBounds).toBeNull()
        expect(b.zoneBounds).toBeNull()
    })

    it('returns empty series, not an error, for an empty history', async () => {
        const { supabase } = makeFakeDb([okRows([])])
        const dto = await Effect.runPromise(getRunProgress(USER, '6m', runDeps(supabase).deps))

        expect(dto.kpis.runs).toBe(0)
        expect(dto.goal).toBeNull()
        expect(dto.buckets.every((bucket) => bucket.runs === 0)).toBe(true)
    })
})

describe('getStrengthProgress', () => {
    const strengthDeps = (supabase: ReturnType<typeof makeFakeDb>['supabase']) => ({
        createClient: () => Effect.succeed(supabase),
        getTimezone: () => Effect.succeed('Europe/Lisbon'),
        now: () => new Date('2026-11-21T12:00:00Z'),
    })

    it('returns the top exercises with their picture', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'w1',
                    local_date: '2026-11-10',
                    strength_sets: [
                        {
                            exercise: 'Squat',
                            exercise_image_url: 'https://lyfta.app/images/exercises/squat.png',
                            source_exercise_id: '7',
                            reps: 5,
                            load_kg: 100,
                        },
                    ],
                },
            ]),
        ])
        const dto = await Effect.runPromise(getStrengthProgress(USER, '3m', strengthDeps(supabase)))

        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-21')
        expect(chains[0]?.eq).toHaveBeenCalledWith('strength_sets.user_id', 'user-1')
        expect(dto.exercises.map((exercise) => exercise.name)).toEqual(['Squat'])
        expect(dto.exercises[0]?.imageUrl).toBe('https://lyfta.app/images/exercises/squat.png')
        expect(dto.exercises[0]?.points).toEqual([
            { date: '2026-11-10', topSetKg: 100, topSetReps: 5 },
        ])
    })

    it('returns empty series for an empty history', async () => {
        const { from, supabase } = makeFakeDb([okRows([])])
        const dto = await Effect.runPromise(
            getStrengthProgress(USER, '12m', strengthDeps(supabase))
        )

        expect(from).toHaveBeenCalledTimes(1)
        expect(dto.exercises).toEqual([])
    })
})

describe('getTriathlonProgress', () => {
    it('ends the range on the local day of the athlete, Sunday night included', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'a1',
                    local_date: '2026-12-06',
                    category: 'run',
                    distance_m: 10000,
                    moving_time_s: 3000,
                },
            ]),
        ])
        const dto = await Effect.runPromise(
            getTriathlonProgress(USER, '3m', {
                createClient: () => Effect.succeed(supabase),
                getProfile: () => Effect.succeed({ ...PROFILE, timezone: 'Europe/Lisbon' }),
                listRaces: () => Effect.succeed([]),
                now: () => new Date('2026-12-06T23:30:00Z'),
            })
        )

        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-12-06')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(dto.buckets.at(-1)).toMatchObject({ start: '2026-11-30', runDistanceM: 10000 })
    })

    it('reads the upcoming races and picks the next event, not an other race', async () => {
        const { supabase } = makeFakeDb([okRows([])])
        const filters: RaceFilter[] = []
        const triathlon: RaceDTO = {
            ...RACE,
            id: 'tri',
            raceType: 'triathlon',
            raceDate: '2027-05-01',
        }
        const dto = await Effect.runPromise(
            getTriathlonProgress(USER, '3m', {
                createClient: () => Effect.succeed(supabase),
                getProfile: () => Effect.succeed({ ...PROFILE, timezone: 'Europe/Lisbon' }),
                listRaces: (_user: User, filter: RaceFilter) => {
                    filters.push(filter)
                    return Effect.succeed([{ ...RACE, raceType: 'other' }, triathlon])
                },
                now: () => new Date('2026-12-06T12:00:00Z'),
            })
        )

        expect(filters).toEqual([{ status: ['upcoming'] }])
        expect(dto.nextRace).toMatchObject({ raceId: 'tri', raceType: 'triathlon' })
    })
})

describe('getPersonalBests', () => {
    it('asks for upcoming and completed races and bounds by the athlete timezone', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'r1',
                    local_date: '2026-11-10',
                    distance_m: 5000,
                    best_efforts: { v: 1, efforts: { '5k': { time_s: 1300, start_s: 0 } } },
                },
            ]),
        ])
        const { deps, filters } = runDeps(supabase, { timezone: 'Pacific/Auckland' })
        const dto = await Effect.runPromise(getPersonalBests(USER, '3m', deps))

        expect(filters).toEqual([{ status: ['upcoming', 'completed'] }])
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(dto.to).toBe('2026-11-22')
        expect(dto.from <= '2026-08-24').toBe(true)
        expect(dto.distances[0]?.best?.timeS).toBe(1300)
    })

    it('counts a completed race as a result', async () => {
        const { supabase } = makeFakeDb([okRows([])])
        const completed: RaceDTO = {
            ...RACE,
            status: 'completed',
            raceDate: '2026-11-01',
            distanceM: 10000,
            resultTimeS: 2900,
        }
        const { deps } = runDeps(supabase, { races: [completed] })
        const dto = await Effect.runPromise(getPersonalBests(USER, '3m', deps))

        expect(dto.distances[1]?.best).toMatchObject({ timeS: 2900, kind: 'race' })
    })
})
