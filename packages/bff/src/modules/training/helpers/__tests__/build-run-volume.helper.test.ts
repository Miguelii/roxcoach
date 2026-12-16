import { describe, expect, it } from 'vitest'
import {
    buildFourWeekAverages,
    buildRunVolume,
} from '@roxcoach/bff/modules/training/helpers/build-run-volume.helper'
import type { HrHistogram } from '@roxcoach/bff/modules/training/types/progress'

type Run = {
    localDate: string
    distanceM: number | null
    movingTimeS: number | null
    avgHr: number | null
    hrHistogram: HrHistogram | null
}

const TODAY = '2026-12-16'

const weekly = (entries: [monday: string, km: number][]): Run[] =>
    entries.map(([localDate, km]) => ({
        localDate,
        distanceM: km * 1000,
        movingTimeS: km * 300,
        avgHr: null,
        hrHistogram: null,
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

const volumeOf = (firstRunDate: string | null, runs = EIGHT_WEEKS) =>
    buildRunVolume({ runs, today: TODAY, firstRunDate })

const WITH_HEART_RATE: HrHistogram = { v: 1, bins: [[150, 600, 2000]] }

const runOn = (localDate: string, hrHistogram: HrHistogram | null): Run => ({
    localDate,
    distanceM: 5000,
    movingTimeS: 1500,
    avgHr: null,
    hrHistogram,
})

const averagesOf = (runs: Run[], weekStarts: string[], firstRunDate: string | null) =>
    buildFourWeekAverages({ runs, weekStarts, today: TODAY, firstRunDate })

describe('buildRunVolume', () => {
    it('sums both periods and leaves out the week under way', () => {
        expect(volumeOf('2026-01-01')).toEqual({
            recent: {
                from: '2026-11-16',
                to: '2026-12-13',
                distanceKm: 148,
                movingTimeS: 44_400,
                runs: 4,
                weeksWithRuns: 4,
                avgHrBpm: null,
                runsWithHeartRate: 0,
            },
            previous: {
                from: '2026-10-19',
                to: '2026-11-15',
                distanceKm: 124,
                movingTimeS: 37_200,
                runs: 4,
                weeksWithRuns: 4,
                avgHrBpm: null,
                runsWithHeartRate: 0,
            },
            historyStartsOn: null,
        })
    })

    it('counts a week with two runs once', () => {
        const runs = weekly([
            ['2026-12-07', 5],
            ['2026-12-13', 6],
        ])

        expect(volumeOf('2026-01-01', runs).recent).toMatchObject({ runs: 2, weeksWithRuns: 1 })
    })

    it('leaves out a run without distance or moving time', () => {
        const runs = [
            {
                localDate: '2026-12-07',
                distanceM: null,
                movingTimeS: 1500,
                avgHr: 190,
                hrHistogram: null,
            },
            {
                localDate: '2026-12-08',
                distanceM: 0,
                movingTimeS: 1500,
                avgHr: 190,
                hrHistogram: null,
            },
            {
                localDate: '2026-12-09',
                distanceM: 5000,
                movingTimeS: null,
                avgHr: 190,
                hrHistogram: null,
            },
            {
                localDate: '2026-12-10',
                distanceM: 5000,
                movingTimeS: 0,
                avgHr: 190,
                hrHistogram: null,
            },
        ]

        expect(volumeOf('2026-01-01', runs).recent).toMatchObject({
            distanceKm: 0,
            movingTimeS: 0,
            runs: 0,
            weeksWithRuns: 0,
            avgHrBpm: null,
        })
    })

    it('averages the heart rate by moving time, over the runs of the period that have one', () => {
        const runs = [
            {
                localDate: '2026-11-10',
                distanceM: 5000,
                movingTimeS: 1500,
                avgHr: 120,
                hrHistogram: null,
            },
            {
                localDate: '2026-11-16',
                distanceM: 5000,
                movingTimeS: 1500,
                avgHr: 150,
                hrHistogram: null,
            },
            {
                localDate: '2026-12-07',
                distanceM: 10_000,
                movingTimeS: 3000,
                avgHr: 160,
                hrHistogram: null,
            },
            {
                localDate: '2026-12-08',
                distanceM: 10_000,
                movingTimeS: 3000,
                avgHr: null,
                hrHistogram: null,
            },
            {
                localDate: '2026-12-14',
                distanceM: 5000,
                movingTimeS: 1500,
                avgHr: 180,
                hrHistogram: null,
            },
        ]
        const volume = volumeOf('2026-01-01', runs)

        // (150 * 1500 + 160 * 3000) / 4500
        expect(volume.recent.avgHrBpm).toBe(157)
        expect(volume.previous.avgHrBpm).toBe(120)
    })

    it('counts the runs with heart rate data among the runs of each period', () => {
        const volume = volumeOf('2026-01-01', [
            runOn('2026-10-18', WITH_HEART_RATE),
            runOn('2026-10-19', WITH_HEART_RATE),
            runOn('2026-11-15', WITH_HEART_RATE),
            runOn('2026-11-16', WITH_HEART_RATE),
            runOn('2026-11-20', null),
            runOn('2026-11-21', { v: 1, bins: [] }),
            { ...runOn('2026-11-22', WITH_HEART_RATE), distanceM: null },
            runOn('2026-12-13', WITH_HEART_RATE),
            runOn('2026-12-14', WITH_HEART_RATE),
        ])

        expect(volume.recent).toMatchObject({ runs: 4, runsWithHeartRate: 2 })
        expect(volume.previous).toMatchObject({ runs: 2, runsWithHeartRate: 2 })
    })

    it.each([
        ['2026-10-22', null],
        ['2026-10-26', '2026-10-26'],
        ['2026-12-15', '2026-12-15'],
        [null, TODAY],
    ])('with a first run on %s the history starts on %s', (first, expected) => {
        expect(volumeOf(first).historyStartsOn).toBe(expected)
    })
})

describe('buildFourWeekAverages', () => {
    it('averages each complete week with the three before it', () => {
        const averages = averagesOf(EIGHT_WEEKS, ['2026-12-07', '2026-12-14'], '2026-01-01')

        expect(averages.get('2026-12-07')).toEqual({ distanceKm: 37, movingTimeS: 11_100, runs: 1 })
        expect(averages.get('2026-12-14')).toBeNull()
    })

    it('counts an empty week as zero', () => {
        const runs = weekly([
            ['2026-08-31', 20],
            ['2026-09-07', 20],
            ['2026-09-14', 20],
        ])

        expect(averagesOf(runs, ['2026-09-21'], '2026-01-01').get('2026-09-21')).toEqual({
            distanceKm: 15,
            movingTimeS: 4500,
            runs: 0.75,
        })
    })

    it('has no average before four weeks of history', () => {
        const averages = averagesOf(EIGHT_WEEKS, ['2026-11-30', '2026-12-07'], '2026-11-18')

        expect(averages.get('2026-11-30')).toBeNull()
        expect(averages.get('2026-12-07')).not.toBeNull()
    })
})
