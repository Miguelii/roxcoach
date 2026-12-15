import { describe, expect, it } from 'vitest'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import { buildTriathlonProgress } from '@roxcoach/bff/modules/training/helpers/build-triathlon-progress.helper'

type Row = Parameters<typeof buildTriathlonProgress>[0]['activities'][number]

const TODAY = '2026-12-02'

const row = (overrides: Partial<Row>): Row => ({
    localDate: '2026-11-30',
    category: 'run',
    distanceM: 5000,
    movingTimeS: 1500,
    ...overrides,
})

const bucketOf = (activities: Row[], start: string) =>
    buildTriathlonProgress({ activities, today: TODAY, range: '3m', nextRace: null }).buckets.find(
        (bucket) => bucket.start === start
    )

describe('buildTriathlonProgress', () => {
    it('returns every week of the range, empty weeks as zeros', () => {
        const { buckets } = buildTriathlonProgress({
            activities: [],
            today: TODAY,
            range: '3m',
            nextRace: null,
        })

        expect(buckets).toHaveLength(13)
        expect(buckets[0]?.start).toBe('2026-09-07')
        expect(buckets.at(-1)?.start).toBe('2026-11-30')
        expect(buckets[0]).toEqual({
            start: '2026-09-07',
            runDistanceM: 0,
            runMovingTimeS: 0,
            runs: 0,
            rideDistanceM: 0,
            rideMovingTimeS: 0,
            rides: 0,
            strengthSessions: 0,
        })
    })

    it('puts a Sunday and the next Monday in different weeks', () => {
        const activities = [row({ localDate: '2026-11-29' }), row({ localDate: '2026-11-30' })]

        expect(bucketOf(activities, '2026-11-23')?.runs).toBe(1)
        expect(bucketOf(activities, '2026-11-30')?.runs).toBe(1)
    })

    it('sums run distance and moving time of a week', () => {
        const bucket = bucketOf(
            [
                row({ distanceM: 5000, movingTimeS: 1500 }),
                row({ distanceM: 10000, movingTimeS: 3000 }),
            ],
            '2026-11-30'
        )

        expect(bucket).toMatchObject({ runDistanceM: 15000, runMovingTimeS: 4500, runs: 2 })
    })

    it('counts a ride without distance or time as a ride with zero km', () => {
        const bucket = bucketOf(
            [row({ category: 'ride', distanceM: null, movingTimeS: null })],
            '2026-11-30'
        )

        expect(bucket).toMatchObject({ rides: 1, rideDistanceM: 0, rideMovingTimeS: 0 })
    })

    it('counts every strength workout as a session, two on one day included', () => {
        const bucket = bucketOf(
            [row({ category: 'strength' }), row({ category: 'strength' })],
            '2026-11-30'
        )

        expect(bucket?.strengthSessions).toBe(2)
    })

    it('never counts a ride in the run fields', () => {
        const bucket = bucketOf(
            [row({ category: 'ride', distanceM: 40000, movingTimeS: 5400 })],
            '2026-11-30'
        )

        expect(bucket).toMatchObject({
            runDistanceM: 0,
            runMovingTimeS: 0,
            runs: 0,
            rideDistanceM: 40000,
            rideMovingTimeS: 5400,
            rides: 1,
        })
    })
})

describe('buildTriathlonProgress next race', () => {
    const RACE: RaceDTO = {
        id: 'race-1',
        name: 'IRONMAN 70.3 Portugal',
        raceType: 'ironman',
        raceDate: '2027-03-21',
        location: 'Cascais',
        distanceM: null,
        hyroxDivision: null,
        targetTimeS: 21600,
        priority: 'A',
        status: 'upcoming',
        resultTimeS: null,
        notes: null,
    }

    it('carries the race with its days left', () => {
        const { nextRace } = buildTriathlonProgress({
            activities: [],
            today: TODAY,
            range: '3m',
            nextRace: RACE,
        })

        expect(nextRace).toEqual({
            raceId: 'race-1',
            name: 'IRONMAN 70.3 Portugal',
            raceType: 'ironman',
            raceDate: '2027-03-21',
            daysLeft: 109,
            targetTimeS: 21600,
            priority: 'A',
            racePaceSPerKm: null,
        })
    })

    it('carries the pace of a running race and of a hyrox', () => {
        const paceOf = (race: RaceDTO) =>
            buildTriathlonProgress({ activities: [], today: TODAY, range: '3m', nextRace: race })
                .nextRace?.racePaceSPerKm

        expect(paceOf({ ...RACE, raceType: 'running', distanceM: 10_000, targetTimeS: 2400 })).toBe(
            240
        )
        expect(paceOf({ ...RACE, raceType: 'hyrox', targetTimeS: 4200 })).toBeGreaterThan(0)
    })

    it('has no next race without one', () => {
        expect(
            buildTriathlonProgress({ activities: [], today: TODAY, range: '3m', nextRace: null })
                .nextRace
        ).toBeNull()
    })
})
