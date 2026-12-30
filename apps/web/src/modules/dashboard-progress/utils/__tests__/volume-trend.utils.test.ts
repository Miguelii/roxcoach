import { describe, expect, it } from 'vitest'
import type { RunBucketDTO, RunVolumeDTO } from '@roxcoach/bff/modules/training/types/progress'
import { dateRangeLabel } from '@/modules/dashboard-progress/utils/progress.utils'
import {
    currentWeekText,
    fourWeeksSummary,
    volumeBars,
    volumeChange,
    weeklyText,
} from '@/modules/dashboard-progress/utils/volume-trend.utils'

type Overrides = {
    recent?: Partial<RunVolumeDTO['recent']>
    previous?: Partial<RunVolumeDTO['previous']>
    historyStartsOn?: string
}

const NO_RUNS = { distanceKm: 0, movingTimeS: 0, sessions: 0, activeWeeks: 0 }

const volume = ({ recent, previous, historyStartsOn }: Overrides = {}): RunVolumeDTO => ({
    recent: {
        from: '2026-11-16',
        to: '2026-12-13',
        distanceKm: 148,
        movingTimeS: 48_000,
        sessions: 14,
        activeWeeks: 4,
        avgHrBpm: null,
        runsWithHeartRate: 14,
        ...recent,
    },
    previous: {
        from: '2026-10-19',
        to: '2026-11-15',
        distanceKm: 124,
        movingTimeS: 40_920,
        sessions: 12,
        activeWeeks: 4,
        avgHrBpm: null,
        runsWithHeartRate: 12,
        ...previous,
    },
    historyStartsOn: historyStartsOn ?? null,
})

const FIRST_RUN_IN_NOVEMBER =
    'Your first run here is from 3 Nov 2026, so there are not 8 full weeks to compare yet.'

describe('volumeChange', () => {
    it.each([
        ['distance', 24, '(+19%) vs 124.0 km, 19 Oct to 15 Nov'],
        ['time', 7080, '(+17%) vs 11h 22m, 19 Oct to 15 Nov'],
        ['sessions', 2, '(+17%) vs 12 runs, 19 Oct to 15 Nov'],
    ] as const)('compares %s', (metric, delta, text) => {
        const change = volumeChange(volume(), metric, 'run')

        expect(change.delta).toBeCloseTo(delta)
        expect(change.text).toBe(text)
    })

    it('shows a full drop when the last four weeks have no runs', () => {
        const change = volumeChange(volume({ recent: NO_RUNS }), 'distance', 'run')

        expect(change).toEqual({ delta: -124, text: '(-100%) vs 124.0 km, 19 Oct to 15 Nov' })
    })

    it.each([
        ['distance', { distanceKm: 124.04 }],
        ['time', { movingTimeS: 40_950 }],
        ['sessions', { sessions: 12 }],
    ] as const)('reads as the same when %s shows the same value', (metric, recent) => {
        expect(volumeChange(volume({ recent }), metric, 'run')).toEqual({
            delta: null,
            text: 'Same as 19 Oct to 15 Nov',
        })
    })

    it('says under 1% instead of rounding a change to zero', () => {
        const change = volumeChange(volume({ recent: { distanceKm: 124.1 } }), 'distance', 'run')

        expect(change.delta).toBeCloseTo(0.1)
        expect(change.text).toBe('(under 1%) vs 124.0 km, 19 Oct to 15 Nov')
    })

    it.each(['distance', 'time', 'sessions'] as const)(
        'has no change in %s when the four weeks before have no runs',
        (metric) => {
            expect(volumeChange(volume({ previous: NO_RUNS }), metric, 'run')).toEqual({
                delta: null,
                text: 'No recorded runs from 19 Oct to 15 Nov',
            })
        }
    )

    it('has no percentage over a value shown as zero', () => {
        const previous = { distanceKm: 0.04, movingTimeS: 20, sessions: 1, activeWeeks: 1 }

        expect(volumeChange(volume({ previous }), 'distance', 'run')).toEqual({
            delta: 148,
            text: 'vs 0.0 km, 19 Oct to 15 Nov',
        })
        expect(volumeChange(volume({ previous }), 'sessions', 'run').text).toContain('vs 1 run, ')
    })

    it('explains a short history instead of comparing', () => {
        expect(volumeChange(volume({ historyStartsOn: '2026-11-03' }), 'distance', 'run')).toEqual({
            delta: null,
            text: FIRST_RUN_IN_NOVEMBER,
        })
        expect(
            volumeChange(
                volume({ recent: NO_RUNS, previous: NO_RUNS, historyStartsOn: '2026-12-15' }),
                'distance',
                'run'
            )
        ).toEqual({
            delta: null,
            text: 'Your first run here is from 15 Dec 2026, so there are not 8 full weeks to compare yet.',
        })
    })
})

describe('the texts of a ride', () => {
    it('counts and names rides', () => {
        expect(volumeChange(volume(), 'sessions', 'ride').text).toBe(
            '(+17%) vs 12 rides, 19 Oct to 15 Nov'
        )
        expect(volumeChange(volume({ previous: NO_RUNS }), 'distance', 'ride').text).toBe(
            'No recorded rides from 19 Oct to 15 Nov'
        )
        expect(
            volumeChange(volume({ historyStartsOn: '2026-11-03' }), 'distance', 'ride').text
        ).toBe(
            'Your first ride here is from 3 Nov 2026, so there are not 8 full weeks to compare yet.'
        )
    })

    it('says in how many weeks the athlete rode', () => {
        const recent = { activeWeeks: 3 }

        expect(weeklyText(volume({ recent }), 'distance', 'ride')).toBe(
            '37.0 km a week. Rode in 3 of 4 weeks, 4 of 4 before.'
        )
        expect(weeklyText(volume(), 'sessions', 'ride')).toBe(
            '3.5 rides a week. Rode in 4 of 4 weeks, 4 of 4 before.'
        )
    })

    it('names the rides of the week under way', () => {
        const week = { distanceKm: 40, movingTimeS: 7200, sessions: 1 }

        expect(currentWeekText(week, 'sessions', 'ride')).toBe('This week so far: 1 ride')
        expect(currentWeekText({ ...week, sessions: 0 }, 'distance', 'ride')).toBe(
            'This week so far: no recorded rides'
        )
    })

    it('describes the chart of the rides', () => {
        expect(fourWeeksSummary(volume(), 'sessions', 'ride')).toBe(
            'Rides per week. Last 4 weeks, 16 Nov to 13 Dec: 14 rides, 2 rides more than 19 Oct to 15 Nov.'
        )
    })
})

describe('weeklyText', () => {
    it.each([
        ['distance', '37.0 km a week. Ran in 4 of 4 weeks, 4 of 4 before.'],
        ['time', '3h 20m a week. Ran in 4 of 4 weeks, 4 of 4 before.'],
        ['sessions', '3.5 runs a week. Ran in 4 of 4 weeks, 4 of 4 before.'],
    ] as const)('gives the mean week in %s and the weeks with runs', (metric, text) => {
        expect(weeklyText(volume(), metric, 'run')).toBe(text)
    })

    it('keeps the mean when the history covers the last four weeks only', () => {
        expect(weeklyText(volume({ historyStartsOn: '2026-11-18' }), 'distance', 'run')).toBe(
            '37.0 km a week. Ran in 4 of 4 weeks.'
        )
    })

    it('leaves the mean out when the first run is after the four weeks start', () => {
        expect(weeklyText(volume({ historyStartsOn: '2026-11-23' }), 'distance', 'run')).toBe(
            'Ran in 4 of 4 weeks.'
        )
    })
})

describe('currentWeekText', () => {
    const week = { distanceKm: 12.3, movingTimeS: 4000, sessions: 1 }

    it.each([
        ['distance', 'This week so far: 12.3 km'],
        ['time', 'This week so far: 1h 06m'],
        ['sessions', 'This week so far: 1 run'],
    ] as const)('gives the week under way in %s', (metric, text) => {
        expect(currentWeekText(week, metric, 'run')).toBe(text)
    })

    it('says when the week has no runs', () => {
        expect(currentWeekText({ distanceKm: 0, movingTimeS: 0, sessions: 0 }, 'time', 'run')).toBe(
            'This week so far: no recorded runs'
        )
    })
})

describe('fourWeeksSummary', () => {
    it.each([
        [volume(), '148.0 km, 24.0 km more than 19 Oct to 15 Nov.'],
        [volume({ recent: { distanceKm: 100 } }), '100.0 km, 24.0 km less than 19 Oct to 15 Nov.'],
        [volume({ previous: NO_RUNS }), '148.0 km. No recorded runs from 19 Oct to 15 Nov.'],
        [volume({ historyStartsOn: '2026-11-03' }), `148.0 km. ${FIRST_RUN_IN_NOVEMBER}`],
    ])('describes the chart, case %#', (input, ending) => {
        expect(fourWeeksSummary(input, 'distance', 'run')).toBe(
            `Distance per week. Last 4 weeks, 16 Nov to 13 Dec: ${ending}`
        )
    })

    it('names the unit of the runs', () => {
        expect(fourWeeksSummary(volume(), 'sessions', 'run')).toBe(
            'Runs per week. Last 4 weeks, 16 Nov to 13 Dec: 14 runs, 2 runs more than 19 Oct to 15 Nov.'
        )
    })
})

const week = (start: string, distanceKm: number, averageKm: number | null): RunBucketDTO => ({
    start,
    paceSecPerKm: null,
    distanceKm,
    movingTimeS: distanceKm * 300,
    sessions: 2,
    avgHrBpm: null,
    zones: [],
    fourWeekAverage:
        averageKm === null
            ? null
            : { distanceKm: averageKm, movingTimeS: averageKm * 300, sessions: 1.5 },
})

describe('volumeBars', () => {
    const weeks = [
        week('2026-11-30', 36, null),
        week('2026-12-07', 40, 37),
        week('2026-12-14', 12.3, null),
    ]

    it('marks the weeks shown, the week under way and the average', () => {
        expect(volumeBars(weeks, 'distance', { from: '2026-12-07', to: '2026-12-13' })).toEqual([
            { label: '30 Nov', value: 36, isSelected: false, isPartial: false, average: null },
            { label: '7 Dec', value: 40, isSelected: true, isPartial: false, average: 37 },
            { label: '14 Dec', value: 12.3, isSelected: false, isPartial: true, average: null },
        ])
    })

    it('follows the metric', () => {
        const bars = volumeBars(weeks, 'sessions', { from: '2026-12-14', to: '2026-12-14' })

        expect(bars[1]).toMatchObject({ value: 2, average: 1.5, isSelected: false })
        expect(bars[2]).toMatchObject({ value: 2, isSelected: true, isPartial: true })
    })
})

describe('dateRangeLabel', () => {
    it.each([
        ['2026-10-19', '2026-11-15', '19 Oct to 15 Nov'],
        ['2026-11-02', '2026-11-29', '2 to 29 Nov'],
        ['2026-12-07', '2027-01-03', '7 Dec to 3 Jan'],
    ])('names the days from %s to %s', (from, to, label) => {
        expect(dateRangeLabel(from, to)).toBe(label)
    })
})
