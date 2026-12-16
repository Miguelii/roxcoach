/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { describe, expect, it } from 'vitest'
import type { RunBucketDTO } from '@roxcoach/bff/modules/training/types/progress'
import {
    averageSpeed,
    bucketLabel,
    bucketRangeLabel,
    exerciseInsights,
    strengthSummary,
    dayLabel,
    daysLeftLabel,
    defaultZone,
    emptyRangeText,
    paceSummary,
    rangeLabel,
    speedSummary,
    weeksAtGoal,
    zoneSeries,
    zonesWithData,
} from '@/modules/dashboard/progress/progress-utils'

const bucket = (start: string, paceSecPerKm: number | null): RunBucketDTO => ({
    start,
    paceSecPerKm,
    distanceKm: 0,
    movingTimeS: 0,
    sessions: 0,
    avgHrBpm: null,
    fourWeekAverage: null,
    zones: [],
})

const DEFAULT_MINUTES = { z2: 20, z3: 10 }

const zoneBucket = (
    start: string,
    z2: number | null,
    z3: number | null = null,
    minutes = DEFAULT_MINUTES
): RunBucketDTO => ({
    ...bucket(start, null),
    zones: [
        { zone: 1, paceSecPerKm: null, minutes: 0 },
        { zone: 2, paceSecPerKm: z2, minutes: z2 === null ? 0 : minutes.z2 },
        { zone: 3, paceSecPerKm: z3, minutes: z3 === null ? 0 : minutes.z3 },
        { zone: 4, paceSecPerKm: null, minutes: 0 },
        { zone: 5, paceSecPerKm: null, minutes: 0 },
    ],
})

const STARTS = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09']
const z2Weeks = (paces: Array<number | null>) =>
    paces.map((pace, index) => zoneBucket(STARTS[index] ?? '2026-11-16', pace))

describe('bucketLabel', () => {
    it('labels a week by its first day and a month by month and year', () => {
        expect(bucketLabel('2026-11-16', 'week')).toBe('16 Nov')
        expect(bucketLabel('2026-11-01', 'month')).toBe('Nov 26')
    })
})

describe('dayLabel', () => {
    it('labels a date with its weekday', () => {
        expect(dayLabel('2026-11-18')).toBe('Wed 18 Nov')
    })
})

describe('rangeLabel', () => {
    it('spells the range in months', () => {
        expect(rangeLabel('3m')).toBe('3 months')
        expect(rangeLabel('12m')).toBe('12 months')
    })
})

describe('daysLeftLabel', () => {
    it.each([
        [0, 'today'],
        [-2, 'today'],
        [1, 'tomorrow'],
        [23, 'in 23 days'],
    ])('says %d days as "%s"', (days, text) => {
        expect(daysLeftLabel(days)).toBe(text)
    })
})

describe('paceSummary', () => {
    it('gives the average of the range without a verdict', () => {
        expect(paceSummary(324, '12m')).toBe(
            'Average pace 5:24 /km over 12 months, easy and hard runs together.'
        )
        expect(paceSummary(null, '3m')).toBe('No pace data in this range.')
    })
})

describe('emptyRangeText', () => {
    it.each([
        ['3m', true, 'No recorded runs in the last 3 months. Pick a longer range or upload a run.'],
        ['6m', true, 'No recorded runs in the last 6 months. Pick a longer range or upload a run.'],
        ['12m', true, 'No recorded runs in the last 12 months. Upload a run to see your pace.'],
        ['3m', false, 'Upload a run to see your pace.'],
    ] as const)('explains an empty range of %s, with older runs %s', (range, hasSessions, text) => {
        expect(emptyRangeText(range, hasSessions, 'run')).toBe(text)
    })

    it.each([
        [
            '3m',
            true,
            'No recorded rides in the last 3 months. Pick a longer range or upload a ride.',
        ],
        ['12m', true, 'No recorded rides in the last 12 months. Upload a ride to see your speed.'],
        ['3m', false, 'Upload a ride to see your speed.'],
    ] as const)('explains an empty range of rides, %s, %s', (range, hasSessions, text) => {
        expect(emptyRangeText(range, hasSessions, 'ride')).toBe(text)
    })
})

describe('average speed', () => {
    it('divides the distance by the moving time', () => {
        expect(averageSpeed({ distanceKm: 24.9, movingTimeS: 4506, sessions: 1 })).toBe('19.9 km/h')
        expect(averageSpeed({ distanceKm: 0, movingTimeS: 0, sessions: 0 })).toBeNull()
    })

    it('says the average of the range without a verdict', () => {
        expect(speedSummary({ distanceKm: 24.9, movingTimeS: 4506, sessions: 1 }, '12m')).toBe(
            'Average speed 19.9 km/h over 12 months, easy and hard rides together.'
        )
        expect(speedSummary({ distanceKm: 0, movingTimeS: 0, sessions: 0 }, '3m')).toBe(
            'No speed data in this range.'
        )
    })
})

describe('zonesWithData', () => {
    it('lists only the zones with a point in the range, lowest first', () => {
        expect(
            zonesWithData([
                zoneBucket(STARTS[0] ?? '', null, 330),
                zoneBucket(STARTS[1] ?? '', 360),
            ])
        ).toEqual([2, 3])
        expect(zonesWithData([])).toEqual([])
    })
})

describe('defaultZone', () => {
    it('picks the zone with the most minutes, a tie going to the lower zone', () => {
        expect(defaultZone([zoneBucket(STARTS[0] ?? '', 360, 330, { z2: 10, z3: 30 })])).toBe(3)
        expect(defaultZone([zoneBucket(STARTS[0] ?? '', 360, 330, { z2: 15, z3: 15 })])).toBe(2)
    })

    it('is null without zone data', () => {
        expect(defaultZone(z2Weeks([null, null]))).toBeNull()
    })
})

describe('zoneSeries', () => {
    it('starts at the first point and trails a trend over the last 3 points with data', () => {
        const [series] = zoneSeries(z2Weeks([null, 360, 350, null, 340, 330]), [2])
        const points = series?.points ?? []

        expect(points.map((point) => point.start)).toEqual(STARTS.slice(1))
        expect(points.map((point) => point.paceSecPerKm)).toEqual([360, 350, null, 340, 330])
        expect(points.map((point) => point.trendSecPerKm)).toEqual([360, 355, null, 350, 340])
        expect(points.map((point) => point.minutes)).toEqual([20, 20, 0, 20, 20])
    })

    it('is empty for a zone without data', () => {
        expect(zoneSeries(z2Weeks([360]), [4])).toEqual([])
    })

    it('aligns every zone on the first bucket where any of them has data', () => {
        const buckets = [
            zoneBucket(STARTS[0] ?? '', null, null),
            zoneBucket(STARTS[1] ?? '', null, 330),
            zoneBucket(STARTS[2] ?? '', 360, 320),
        ]
        const series = zoneSeries(buckets, [2, 3, 4])

        expect(series.map(({ zone }) => zone)).toEqual([2, 3])
        expect(series.map(({ points }) => points.map((point) => point.start))).toEqual([
            STARTS.slice(1, 3),
            STARTS.slice(1, 3),
        ])
        expect(series[0]?.points.map((point) => point.paceSecPerKm)).toEqual([null, 360])
    })
})

describe('bucketRangeLabel', () => {
    it('names a week by its number and its days, naming the month once', () => {
        expect(bucketRangeLabel('2026-11-16', 'week')).toBe('Week 47 · 16 to 22 Nov')
    })

    it('names both months when the week crosses a month', () => {
        expect(bucketRangeLabel('2026-11-30', 'week')).toBe('Week 49 · 30 Nov to 6 Dec')
    })

    it('names a month with its year', () => {
        expect(bucketRangeLabel('2026-11-01', 'month')).toBe('November 2026')
    })
})

describe('exerciseInsights', () => {
    const point = (date: string, topSetKg: number, topSetReps: number) => ({
        date,
        topSetKg,
        topSetReps,
    })
    const verdict = (first: [number, number], last: [number, number]) =>
        exerciseInsights([
            point('2026-10-05', first[0], first[1]),
            point('2026-11-02', last[0], last[1]),
        ])?.verdict

    it('needs at least two workouts', () => {
        expect(exerciseInsights([])).toBeNull()
        expect(exerciseInsights([point('2026-10-05', 40, 8)])).toBeNull()
    })

    it('is progress with more weight and the same reps, or the same weight and more reps', () => {
        expect(verdict([40, 8], [45, 8])).toBe('progressing')
        expect(verdict([40, 8], [40, 10])).toBe('progressing')
        expect(verdict([40, 8], [45, 10])).toBe('progressing')
    })

    it('is steady when nothing changed and slipping with less weight or fewer reps', () => {
        expect(verdict([40, 8], [40, 8])).toBe('steady')
        expect(verdict([40, 8], [35, 8])).toBe('declining')
        expect(verdict([40, 8], [40, 6])).toBe('declining')
    })

    it('is a trade when weight and reps move in opposite directions', () => {
        expect(verdict([40, 8], [45, 6])).toBe('mixed')
        expect(verdict([40, 8], [35, 10])).toBe('mixed')
    })

    it('reports the weight and reps change, the first date and when the heaviest set was', () => {
        const insights = exerciseInsights([
            point('2026-10-05', 40, 8),
            point('2026-10-19', 50, 6),
            point('2026-11-02', 45, 8),
        ])

        expect(insights).toMatchObject({
            verdict: 'progressing',
            loadDeltaKg: 5,
            repsDelta: 0,
            firstDate: '2026-10-05',
            heaviestWorkoutsAgo: 1,
        })
    })
})

describe('strengthSummary', () => {
    const lift = (
        name: string,
        points: [string, number, number][],
        imageUrl: string | null = null
    ) => ({
        key: name,
        name,
        imageUrl,
        workouts: points.length,
        points: points.map(([date, topSetKg, topSetReps]) => ({ date, topSetKg, topSetReps })),
    })

    const summary = strengthSummary([
        lift(
            'Press',
            [
                ['2026-10-05', 40, 8],
                ['2026-10-19', 45, 6],
                ['2026-11-02', 50, 8],
            ],
            'https://lyfta.app/images/exercises/press.png'
        ),
        lift(
            'Row',
            [
                ['2026-10-05', 50, 8],
                ['2026-10-19', 40, 8],
                ['2026-11-02', 40, 6],
            ],
            'https://lyfta.app/images/exercises/row.png'
        ),
        lift('Squat', [
            ['2026-10-05', 60, 5],
            ['2026-11-02', 70, 3],
        ]),
        lift('Curl', [['2026-11-02', 20, 10]]),
    ])

    it('counts the lifts by verdict, skipping lifts with one workout', () => {
        expect(summary).toMatchObject({
            rated: 3,
            progressing: 1,
            mixed: 1,
            steady: 0,
            declining: 1,
        })
        expect(summary.slipping).toEqual([
            { name: 'Row', imageUrl: 'https://lyfta.app/images/exercises/row.png' },
        ])
    })

    it('counts a record for each top set heavier than every earlier one, never the first', () => {
        // Press 45 and 50, Squat 70.
        expect(summary.records).toBe(3)
    })

    it('finds the heaviest top set (more reps wins a tie) and the biggest gain in weight', () => {
        expect(summary.heaviest).toEqual({
            name: 'Squat',
            imageUrl: null,
            topSetKg: 70,
            topSetReps: 3,
        })
        expect(summary.bestGain).toEqual({
            name: 'Press',
            loadDeltaKg: 10,
            imageUrl: 'https://lyfta.app/images/exercises/press.png',
        })
    })

    it('averages the change in top set reps over the rated lifts', () => {
        // Press 0, Row -2, Squat -2.
        expect(summary.avgRepsDelta).toBeCloseTo(-1.33, 1)
    })

    it('is empty without lifts to rate', () => {
        expect(strengthSummary([])).toMatchObject({
            rated: 0,
            records: 0,
            heaviest: null,
            avgRepsDelta: null,
            bestGain: null,
        })
    })
})

describe('weeksAtGoal', () => {
    it('leaves the current week out while it is below the goal', () => {
        expect(weeksAtGoal([40, 20, 45, 10], 40, 3)).toEqual({ met: 2, total: 3 })
    })

    it('counts the current week once it reaches the goal', () => {
        expect(weeksAtGoal([40, 20, 45, 41], 40, 3)).toEqual({ met: 3, total: 4 })
    })

    it('is null without a goal', () => {
        expect(weeksAtGoal([40, 20], null, 1)).toBeNull()
    })
})
