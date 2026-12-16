// @vitest-environment node
/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import type { User } from '@supabase/supabase-js'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { getTriathlonProgress } from '@roxcoach/bff/modules/training/services/get-triathlon-progress.service'
import { getPersonalBests } from '@roxcoach/bff/modules/training/services/get-personal-bests.service'
import { getRideProgress } from '@roxcoach/bff/modules/training/services/get-ride-progress.service'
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
            ok({ local_date: '2026-11-10' }),
        ])
        const { deps, filters } = runDeps(supabase, { races: [RACE], timezone: 'Pacific/Auckland' })
        const dto = await Effect.runPromise(getRunProgress(USER, '3m', deps))

        // 2026-11-21T12:00Z is already 2026-11-22 in Auckland.
        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-22')
        expect(chains[0]?.gte).toHaveBeenCalledWith('local_date', '2026-08-03')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(chains[1]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(chains[1]?.limit).toHaveBeenCalledWith(1)
        expect(dto.volume.historyStartsOn).toBe('2026-11-10')
        expect(dto.hasSessions).toBe(true)
        expect(filters).toEqual([{ status: ['upcoming'] }])
        expect(dto.range).toBe('3m')
        expect(dto.zoneBounds).not.toBeNull()
        expect(dto.zoneComparison).toMatchObject({ maxHr: 190, restingHr: 50 })
        expect(dto.goal?.raceId).toBe('race-1')
        expect(dto.kpis.runs).toBe(1)
    })

    it('has no zone bounds when the heart rates are missing or inverted', async () => {
        const missing = makeFakeDb([okRows([]), ok(null)])
        const a = await Effect.runPromise(
            getRunProgress(
                USER,
                '3m',
                runDeps(missing.supabase, { profile: { ...PROFILE, maxHr: null } }).deps
            )
        )
        const inverted = makeFakeDb([okRows([]), ok(null)])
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
        expect(a.zoneComparison).toBeNull()
        expect(b.zoneComparison).toBeNull()
    })

    it('returns empty series, not an error, for an empty history', async () => {
        const { supabase } = makeFakeDb([okRows([]), ok(null)])
        const dto = await Effect.runPromise(getRunProgress(USER, '6m', runDeps(supabase).deps))

        expect(dto.kpis.runs).toBe(0)
        expect(dto.hasSessions).toBe(false)
        expect(dto.goal).toBeNull()
        expect(dto.buckets.every((bucket) => bucket.sessions === 0)).toBe(true)
    })

    it('fails when the first run cannot be read', async () => {
        const { supabase } = makeFakeDb([
            okRows([]),
            { data: null, error: { code: '42501', message: 'denied' } },
        ])
        const exit = await Effect.runPromiseExit(getRunProgress(USER, '3m', runDeps(supabase).deps))

        expect(failureTag(exit)).toBe('ActivityQueryError')
    })
})

describe('getRideProgress', () => {
    it('reads only rides, from three weeks before the range, in the athlete timezone', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([
                {
                    local_date: '2026-11-10',
                    distance_m: 40000,
                    moving_time_s: 7200,
                    avg_hr: 132,
                },
            ]),
            ok({ local_date: '2026-11-10' }),
        ])
        const { deps, filters } = runDeps(supabase, { timezone: 'Pacific/Auckland' })
        const dto = await Effect.runPromise(getRideProgress(USER, '3m', deps))

        for (const chain of chains) {
            expect(chain.eq).toHaveBeenCalledWith('user_id', 'user-1')
            expect(chain.eq).toHaveBeenCalledWith('category', 'ride')
        }
        expect(chains[0]?.gte).toHaveBeenCalledWith('local_date', '2026-08-03')
        expect(chains[0]?.lte).toHaveBeenCalledWith('local_date', '2026-11-22')
        expect(filters).toEqual([])
        expect(dto).toMatchObject({
            range: '3m',
            granularity: 'week',
            hasSessions: true,
            totals: { distanceKm: 40, movingTimeS: 7200, sessions: 1 },
            volume: { recent: { sessions: 1, avgHrBpm: 132 }, historyStartsOn: '2026-11-10' },
        })
    })

    it('returns empty series, not an error, for an athlete without rides', async () => {
        const { supabase } = makeFakeDb([okRows([]), ok(null)])
        const dto = await Effect.runPromise(getRideProgress(USER, '6m', runDeps(supabase).deps))

        expect(dto.hasSessions).toBe(false)
        expect(dto.totals).toEqual({ distanceKm: 0, movingTimeS: 0, sessions: 0 })
        expect(dto.buckets.every((bucket) => bucket.sessions === 0)).toBe(true)
    })

    it('fails when the rides cannot be read', async () => {
        const { supabase } = makeFakeDb([
            { data: null, error: { code: '42501', message: 'denied' } },
            ok(null),
        ])
        const exit = await Effect.runPromiseExit(
            getRideProgress(USER, '3m', runDeps(supabase).deps)
        )

        expect(failureTag(exit)).toBe('ActivityQueryError')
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
                    local_date: '2026-12-06',
                    distance_m: 40000,
                    moving_time_s: 5400,
                    avg_hr: null,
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
        expect(dto.buckets.at(-1)).toMatchObject({ start: '2026-11-30', distanceM: 40000 })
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
        const dto = await Effect.runPromise(
            getPersonalBests(USER, { range: '3m', sport: 'run' }, deps)
        )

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
        const dto = await Effect.runPromise(
            getPersonalBests(USER, { range: '3m', sport: 'run' }, deps)
        )

        expect(dto.distances[1]?.best).toMatchObject({ timeS: 2900, kind: 'race' })
    })

    it('reads only rides for a ride and never asks for races', async () => {
        const { chains, supabase } = makeFakeDb([
            okRows([
                {
                    id: 'b1',
                    local_date: '2026-11-10',
                    distance_m: 41000,
                    best_efforts: { v: 1, efforts: { '20k': { time_s: 2400, start_s: 0 } } },
                },
            ]),
        ])
        const { deps, filters } = runDeps(supabase, { races: [RACE] })
        const dto = await Effect.runPromise(
            getPersonalBests(USER, { range: '3m', sport: 'ride' }, deps)
        )

        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'ride')
        expect(filters).toEqual([])
        expect(dto.distances[0]).toMatchObject({ distance: '20k', best: { timeS: 2400 } })
    })
})
