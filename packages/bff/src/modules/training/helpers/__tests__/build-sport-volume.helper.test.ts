import { describe, expect, it } from 'vitest'
import {
    buildFourWeekAverages,
    buildSportVolume,
} from '@roxcoach/bff/modules/training/helpers/build-sport-volume.helper'

type Activity = {
    localDate: string
    distanceM: number | null
    movingTimeS: number | null
    avgHr: number | null
}

const TODAY = '2026-12-16'

const weekly = (entries: [monday: string, km: number][]): Activity[] =>
    entries.map(([localDate, km]) => ({
        localDate,
        distanceM: km * 1000,
        movingTimeS: km * 300,
        avgHr: null,
    }))

const EIGHT_WEEKS = weekly([
    ['2026-10-19', 30],
    ['2026-10-26', 28],
    ['2026-11-02', 34],
    ['2026-11-09', 32],
    ['2026-11-16', 35],
    ['2026-11-23', 37],
    ['2026-11-30', 36],
    ['2026-12-07', 40],
    ['2026-12-14', 12.3],
])

const volumeOf = (firstActivityDate: string | null, activities = EIGHT_WEEKS) =>
    buildSportVolume({ activities, today: TODAY, firstActivityDate })

const averagesOf = (
    activities: Activity[],
    weekStarts: string[],
    firstActivityDate: string | null
) => buildFourWeekAverages({ activities, weekStarts, today: TODAY, firstActivityDate })

describe('buildSportVolume', () => {
    it('sums both periods and leaves out the week under way', () => {
        expect(volumeOf('2026-01-01')).toEqual({
            recent: {
                from: '2026-11-16',
                to: '2026-12-13',
                distanceKm: 148,
                movingTimeS: 44_400,
                sessions: 4,
                activeWeeks: 4,
                avgHrBpm: null,
            },
            previous: {
                from: '2026-10-19',
                to: '2026-11-15',
                distanceKm: 124,
                movingTimeS: 37_200,
                sessions: 4,
                activeWeeks: 4,
                avgHrBpm: null,
            },
            historyStartsOn: null,
        })
    })

    it('counts a week with two activities once', () => {
        const activities = weekly([
            ['2026-12-07', 5],
            ['2026-12-13', 6],
        ])

        expect(volumeOf('2026-01-01', activities).recent).toMatchObject({
            sessions: 2,
            activeWeeks: 1,
        })
    })

    it('leaves out an activity without distance or moving time', () => {
        const activities = [
            {
                localDate: '2026-12-07',
                distanceM: null,
                movingTimeS: 1500,
                avgHr: 190,
            },
            {
                localDate: '2026-12-08',
                distanceM: 0,
                movingTimeS: 1500,
                avgHr: 190,
            },
            {
                localDate: '2026-12-09',
                distanceM: 5000,
                movingTimeS: null,
                avgHr: 190,
            },
            {
                localDate: '2026-12-10',
                distanceM: 5000,
                movingTimeS: 0,
                avgHr: 190,
            },
        ]

        expect(volumeOf('2026-01-01', activities).recent).toMatchObject({
            distanceKm: 0,
            movingTimeS: 0,
            sessions: 0,
            activeWeeks: 0,
            avgHrBpm: null,
        })
    })

    it('averages the heart rate by moving time, over the activities of the period that have one', () => {
        const activities = [
            {
                localDate: '2026-11-10',
                distanceM: 5000,
                movingTimeS: 1500,
                avgHr: 120,
            },
            {
                localDate: '2026-11-16',
                distanceM: 5000,
                movingTimeS: 1500,
                avgHr: 150,
            },
            {
                localDate: '2026-12-07',
                distanceM: 10_000,
                movingTimeS: 3000,
                avgHr: 160,
            },
            {
                localDate: '2026-12-08',
                distanceM: 10_000,
                movingTimeS: 3000,
                avgHr: null,
            },
            {
                localDate: '2026-12-14',
                distanceM: 5000,
                movingTimeS: 1500,
                avgHr: 180,
            },
        ]
        const volume = volumeOf('2026-01-01', activities)

        // (150 * 1500 + 160 * 3000) / 4500
        expect(volume.recent.avgHrBpm).toBe(157)
        expect(volume.previous.avgHrBpm).toBe(120)
    })

    it.each([
        ['2026-10-22', null],
        ['2026-10-26', '2026-10-26'],
        ['2026-12-15', '2026-12-15'],
        [null, TODAY],
    ])('with a first activity on %s the history starts on %s', (first, expected) => {
        expect(volumeOf(first).historyStartsOn).toBe(expected)
    })
})

describe('buildFourWeekAverages', () => {
    it('averages each complete week with the three before it', () => {
        const averages = averagesOf(EIGHT_WEEKS, ['2026-12-07', '2026-12-14'], '2026-01-01')

        expect(averages.get('2026-12-07')).toEqual({
            distanceKm: 37,
            movingTimeS: 11_100,
            sessions: 1,
        })
        expect(averages.get('2026-12-14')).toBeNull()
    })

    it('counts an empty week as zero', () => {
        const activities = weekly([
            ['2026-08-31', 20],
            ['2026-09-07', 20],
            ['2026-09-14', 20],
        ])

        expect(averagesOf(activities, ['2026-09-21'], '2026-01-01').get('2026-09-21')).toEqual({
            distanceKm: 15,
            movingTimeS: 4500,
            sessions: 0.75,
        })
    })

    it('has no average before four weeks of history', () => {
        const averages = averagesOf(EIGHT_WEEKS, ['2026-11-30', '2026-12-07'], '2026-11-18')

        expect(averages.get('2026-11-30')).toBeNull()
        expect(averages.get('2026-12-07')).not.toBeNull()
    })
})
