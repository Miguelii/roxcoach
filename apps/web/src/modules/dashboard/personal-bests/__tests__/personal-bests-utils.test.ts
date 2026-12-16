import { describe, expect, it } from 'vitest'
import type {
    PersonalBestDTO,
    PersonalBestGoalDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import {
    defaultDistance,
    gapText,
    goalGapOf,
    granularityOf,
    monthTicks,
    periodBests,
    periodResultLabel,
    periodStartNear,
    periodSummary,
    progressSentence,
} from '@/modules/dashboard/personal-bests/personal-bests-utils'

type Point = PersonalBestDTO['points'][number]

const point = (date: string, timeS: number, isNewBest: boolean): Point => ({
    timeS,
    date,
    kind: 'segment',
    activityId: `run-${date}`,
    isNewBest,
})

const goal = (overrides: Partial<PersonalBestGoalDTO> = {}): PersonalBestGoalDTO => ({
    raceId: 'race-1',
    name: 'Lisbon 5K',
    raceDate: '2027-03-01',
    targetTimeS: 1290,
    gapS: 48,
    ...overrides,
})

const item = (overrides: Partial<PersonalBestDTO> = {}): PersonalBestDTO => ({
    distance: '5k',
    best: null,
    goal: null,
    previousBestS: null,
    points: [],
    ...overrides,
})

const best = (timeS: number, date = '2026-11-22') => ({
    timeS,
    date,
    kind: 'segment' as const,
    activityId: 'run-1',
})

describe('defaultDistance', () => {
    it('opens on the distance of the earliest goal', () => {
        expect(
            defaultDistance([
                item({ distance: '5k', best: best(1338) }),
                item({ distance: '10k', goal: goal({ raceDate: '2027-05-01' }) }),
                item({ distance: 'half', goal: goal({ raceDate: '2027-02-01' }) }),
                item({ distance: 'marathon' }),
            ])
        ).toBe('half')
    })

    it('otherwise opens on the first distance with a best', () => {
        expect(
            defaultDistance([
                item({ distance: '5k' }),
                item({ distance: '10k', best: best(2825) }),
                item({ distance: 'half', best: best(6400) }),
                item({ distance: 'marathon' }),
            ])
        ).toBe('10k')
    })

    it('otherwise opens on 5K', () => {
        expect(defaultDistance([item({ distance: 'marathon' })])).toBe('5k')
        expect(defaultDistance([])).toBe('5k')
    })
})

describe('gapText', () => {
    it('says the seconds left under a minute', () => {
        expect(gapText(goal({ gapS: 48 }))).toEqual({ text: '48 s to go', met: false })
    })

    it('says the clock time left from a minute', () => {
        expect(gapText(goal({ gapS: 125 }))).toEqual({ text: '2:05 to go', met: false })
    })

    it('says the goal is met at zero or below', () => {
        expect(gapText(goal({ gapS: 0 }))).toEqual({ text: 'Goal met', met: true })
        expect(gapText(goal({ gapS: -10 }))).toEqual({ text: 'Goal met', met: true })
    })

    it('says there is no goal', () => {
        expect(gapText(null)).toEqual({ text: 'No goal set', met: false })
    })

    it('shows the target of a goal without a best', () => {
        expect(gapText(goal({ gapS: null }))).toEqual({ text: 'Goal 21:30', met: false })
    })
})

describe('progressSentence', () => {
    it('says how much faster the record got over the range', () => {
        expect(
            progressSentence(
                item({
                    best: best(1338),
                    previousBestS: 1422,
                    points: [point('2026-11-22', 1338, true)],
                }),
                '12m'
            )
        ).toBe('1:24 faster over 5K in the last 12 months.')
    })

    it('says there is no new best without an improvement', () => {
        expect(
            progressSentence(
                item({
                    best: best(1338, '2026-05-01'),
                    previousBestS: 1338,
                    points: [point('2026-11-22', 1400, false)],
                }),
                '3m'
            )
        ).toBe('No new 5K best in the last 3 months.')
    })

    it('compares with the first point of the range when there was no record before it', () => {
        expect(
            progressSentence(
                item({
                    best: best(1380),
                    points: [point('2026-10-01', 1410, true), point('2026-11-22', 1380, true)],
                }),
                '6m'
            )
        ).toBe('30 s faster over 5K in the last 6 months.')
    })

    it('makes no comparison with a single point and no record before it', () => {
        expect(
            progressSentence(
                item({ best: best(1338), points: [point('2026-11-22', 1338, true)] }),
                '12m'
            )
        ).toBe('Your first 5K result in this period.')
    })

    it('says there is no result at all', () => {
        expect(progressSentence(item(), '12m')).toBe('No full 5K yet.')
        expect(progressSentence(item({ distance: 'marathon' }), '12m')).toBe(
            'No full marathon yet.'
        )
    })

    it('names the half marathon in lower case inside the sentence', () => {
        expect(
            progressSentence(
                item({ distance: 'half', best: best(6400), previousBestS: 6400 }),
                '3m'
            )
        ).toBe('No new half marathon best in the last 3 months.')
    })
})

describe('granularityOf', () => {
    it('groups the 3 month range by week and the longer ones by month', () => {
        expect(granularityOf('2026-09-21', '2026-12-16')).toBe('week')
        expect(granularityOf('2026-06-22', '2026-12-16')).toBe('month')
    })
})

describe('periodBests', () => {
    const POINTS = [
        point('2026-09-20', 1450, false),
        point('2026-10-05', 1400, true),
        point('2026-10-06', 1420, false),
        point('2026-10-20', 1380, true),
    ]

    it('keeps the fastest result of each month with the number of results', () => {
        expect(periodBests(POINTS, 'month')).toEqual([
            { start: '2026-09-01', granularity: 'month', best: POINTS[0], runCount: 1 },
            { start: '2026-10-01', granularity: 'month', best: POINTS[3], runCount: 3 },
        ])
    })

    it('starts weeks on Monday', () => {
        expect(periodBests(POINTS, 'week').map(({ start }) => start)).toEqual([
            '2026-09-14',
            '2026-10-05',
            '2026-10-19',
        ])
    })

    it('is empty without results', () => {
        expect(periodBests([], 'month')).toEqual([])
    })
})

describe('periodStartNear', () => {
    const periods = periodBests(
        [point('2026-05-31', 1450, false), point('2026-09-02', 1400, true)],
        'month'
    )

    it('picks the month that holds the date', () => {
        expect(periodStartNear(periods, '2026-05-01')).toBe('2026-05-01')
    })

    it('picks the closest month with a result when the month has none', () => {
        expect(periodStartNear(periods, '2026-08-30')).toBe('2026-09-01')
    })

    it('picks nothing without results', () => {
        expect(periodStartNear([], '2026-08-30')).toBeNull()
    })
})

describe('period texts', () => {
    const [period] = periodBests(
        [point('2026-10-05', 1400, true), point('2026-10-06', 1420, false)],
        'month'
    )
    const [single] = periodBests([{ ...point('2026-10-05', 1400, false), kind: 'race' }], 'month')

    it('says the kind of the result and whether it set a record', () => {
        expect(period && periodResultLabel(period)).toBe('New record. In a run, 5 Oct 2026')
        expect(single && periodResultLabel(single)).toBe('Race, 5 Oct 2026')
    })

    it('says how many results it was the best of', () => {
        expect(period && periodSummary(period)).toBe('Best of 2 results, October 2026')
        expect(single && periodSummary(single)).toBe('Only result of October 2026')
    })

    it('says the gap of that result to the goal', () => {
        expect(goalGapOf(goal({ targetTimeS: 1290 }), 1400)).toBe('1:50 to go')
        expect(goalGapOf(null, 1400)).toBeNull()
    })
})

describe('monthTicks', () => {
    it('returns the UTC start of every month inside the range', () => {
        expect(monthTicks('2026-09-15', '2026-12-01')).toEqual([
            Date.UTC(2026, 9, 1),
            Date.UTC(2026, 10, 1),
            Date.UTC(2026, 11, 1),
        ])
    })

    it('crosses the year and includes a range that starts on the first', () => {
        expect(monthTicks('2026-12-01', '2027-01-10')).toEqual([
            Date.UTC(2026, 11, 1),
            Date.UTC(2027, 0, 1),
        ])
    })
})
