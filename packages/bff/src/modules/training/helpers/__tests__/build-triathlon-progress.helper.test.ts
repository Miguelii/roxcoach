import { describe, expect, it } from 'vitest'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import { buildTriathlonProgress } from '@roxcoach/bff/modules/training/helpers/build-triathlon-progress.helper'

type Ride = Parameters<typeof buildTriathlonProgress>[0]['rides'][number]

const TODAY = '2026-12-02'

const ride = (overrides: Partial<Ride> = {}): Ride => ({
    localDate: '2026-11-30',
    distanceM: 40000,
    movingTimeS: 5400,
    ...overrides,
})

const bucketOf = (rides: Ride[], start: string) =>
    buildTriathlonProgress({ rides, today: TODAY, range: '3m', nextRace: null }).buckets.find(
        (bucket) => bucket.start === start
    )

describe('buildTriathlonProgress', () => {
    it('returns every week of the range, empty weeks as zeros', () => {
        const { buckets } = buildTriathlonProgress({
            rides: [],
            today: TODAY,
            range: '3m',
            nextRace: null,
        })

        expect(buckets).toHaveLength(13)
        expect(buckets.at(-1)?.start).toBe('2026-11-30')
        expect(buckets[0]).toEqual({ start: '2026-09-07', distanceM: 0, movingTimeS: 0, rides: 0 })
    })

    it('puts a Sunday and the next Monday in different weeks', () => {
        const rides = [ride({ localDate: '2026-11-29' }), ride({ localDate: '2026-11-30' })]

        expect(bucketOf(rides, '2026-11-23')?.rides).toBe(1)
        expect(bucketOf(rides, '2026-11-30')?.rides).toBe(1)
    })

    it('sums the distance and moving time of the rides of a week', () => {
        expect(
            bucketOf([ride(), ride({ distanceM: 20000, movingTimeS: 2600 })], '2026-11-30')
        ).toEqual({ start: '2026-11-30', distanceM: 60000, movingTimeS: 8000, rides: 2 })
    })

    it('counts a ride without distance or time as a ride with zero km', () => {
        expect(
            bucketOf([ride({ distanceM: null, movingTimeS: null })], '2026-11-30')
        ).toMatchObject({
            rides: 1,
            distanceM: 0,
            movingTimeS: 0,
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
            rides: [],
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
            buildTriathlonProgress({ rides: [], today: TODAY, range: '3m', nextRace: race })
                .nextRace?.racePaceSPerKm

        expect(paceOf({ ...RACE, raceType: 'running', distanceM: 10_000, targetTimeS: 2400 })).toBe(
            240
        )
        expect(paceOf({ ...RACE, raceType: 'hyrox', targetTimeS: 4200 })).toBeGreaterThan(0)
    })

    it('has no next race without one', () => {
        expect(
            buildTriathlonProgress({ rides: [], today: TODAY, range: '3m', nextRace: null })
                .nextRace
        ).toBeNull()
    })
})
