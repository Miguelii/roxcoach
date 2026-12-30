/* oxlint-disable max-lines -- one suite per module, one case per behavior */
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type {
    RunBucketDTO,
    RunProgressDTO,
    RunTypePaceDTO,
    RunVolumeDTO,
    ZoneComparisonDTO,
    ZoneEffortDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { makeItem } from '@/modules/calendar/__fixtures__/fixtures'
import { ProgressHero } from '@/modules/dashboard-progress/components/shared/progress-hero'
import { RecentActivities } from '@/modules/dashboard-progress/components/shared/recent-activities'
import {
    RunProgressLoading,
    RunProgressView,
} from '@/modules/dashboard-progress/components/run/run-progress-view'

const renderWithUrl = (ui: ReactElement) => render(ui, { wrapper: withNuqsTestingAdapter() })

const zones = (z2: number | null, z3: number | null): RunBucketDTO['zones'] => [
    { zone: 1, paceSecPerKm: null, minutes: 0 },
    { zone: 2, paceSecPerKm: z2, minutes: z2 === null ? 0 : 20 },
    { zone: 3, paceSecPerKm: z3, minutes: z3 === null ? 0 : 8 },
    { zone: 4, paceSecPerKm: null, minutes: 0 },
    { zone: 5, paceSecPerKm: null, minutes: 0 },
]

const bucket = (
    start: string,
    pace: number | null,
    z2: number | null = null,
    avgHrBpm: number | null = null
): RunBucketDTO => ({
    start,
    paceSecPerKm: pace,
    distanceKm: pace === null ? 0 : 20,
    movingTimeS: pace === null ? 0 : 6000,
    sessions: pace === null ? 0 : 3,
    avgHrBpm,
    zones: zones(z2, z2 === null ? null : z2 - 30),
    fourWeekAverage: null,
})

const WEEKS = [
    bucket('2026-10-12', 330, 360),
    bucket('2026-10-19', 325, 355),
    bucket('2026-10-26', null),
    bucket('2026-11-02', 318, 350),
    { ...bucket('2026-11-09', 312, 345), distanceKm: 25 },
]

const VOLUME: RunVolumeDTO = {
    recent: {
        from: '2026-10-12',
        to: '2026-11-08',
        distanceKm: 60,
        movingTimeS: 18_000,
        sessions: 9,
        activeWeeks: 3,
        avgHrBpm: 152,
        runsWithHeartRate: 9,
    },
    previous: {
        from: '2026-09-14',
        to: '2026-10-11',
        distanceKm: 48,
        movingTimeS: 14_400,
        sessions: 8,
        activeWeeks: 4,
        avgHrBpm: 155,
        runsWithHeartRate: 7,
    },
    historyStartsOn: null,
}

const NO_EFFORT = { paceSecPerKm: null, minutes: 0, runs: 0 }

const emptyZone = (zone: ZoneEffortDTO['zone']): ZoneEffortDTO => ({
    zone,
    recent: NO_EFFORT,
    previous: NO_EFFORT,
    isComparable: false,
})

const COMPARISON: ZoneComparisonDTO = {
    recent: { from: '2026-10-12', to: '2026-11-08' },
    previous: { from: '2026-09-14', to: '2026-10-11' },
    maxHr: 190,
    restingHr: 50,
    zones: [
        emptyZone(1),
        {
            zone: 2,
            recent: { paceSecPerKm: 342, minutes: 212, runs: 9 },
            previous: { paceSecPerKm: 350, minutes: 168, runs: 7 },
            isComparable: true,
        },
        {
            zone: 3,
            recent: { paceSecPerKm: 310, minutes: 6, runs: 1 },
            previous: NO_EFFORT,
            isComparable: false,
        },
        emptyZone(4),
        emptyZone(5),
    ],
}

const CHILL_RUNS: RunTypePaceDTO = {
    runType: 'chill',
    paceSecPerKm: 345,
    runs: 9,
    recent: { paceSecPerKm: 342, runs: 5 },
    previous: { paceSecPerKm: 350, runs: 4 },
    isComparable: true,
    points: [{ start: '2026-11-09', paceSecPerKm: 342, runs: 2 }],
}

const LONG_RUNS: RunTypePaceDTO = {
    runType: 'long',
    paceSecPerKm: 321,
    runs: 3,
    recent: { paceSecPerKm: 321, runs: 2 },
    previous: { paceSecPerKm: 325, runs: 1 },
    isComparable: false,
    points: [{ start: '2026-11-09', paceSecPerKm: 321, runs: 1 }],
}

const data = (overrides: Partial<RunProgressDTO> = {}): RunProgressDTO => ({
    range: '3m',
    granularity: 'week',
    hasSessions: true,
    buckets: WEEKS,
    zoneBounds: zoneBoundsBpm({ maxHr: 190, restingHr: 50 }),
    hasZoneData: true,
    zoneComparison: COMPARISON,
    intensity: null,
    runTypePaces: [LONG_RUNS, CHILL_RUNS],
    volume: VOLUME,
    goal: {
        raceId: 'r1',
        name: 'Lisbon 10K',
        raceDate: '2026-12-13',
        daysLeft: 23,
        distanceM: 10_000,
        targetTimeS: 2700,
        paceSecPerKm: 270,
    },
    kpis: {
        avgPaceSecPerKm: 321,
        distanceKm: 80,
        runs: 12,
        recentPaceSecPerKm: 312,
    },
    ...overrides,
})

const ITEMS = [
    makeItem({
        id: 'r1',
        name: 'Tempo',
        startedAt: '2026-11-16T07:00:00+00:00',
        localDate: '2026-11-16',
        distanceM: 8000,
        movingTimeS: 2400,
        avgSpeedMps: 3.33,
    }),
    makeItem({
        id: 'r2',
        name: 'Long run',
        startedAt: '2026-11-18T07:00:00+00:00',
        localDate: '2026-11-18',
        distanceM: 10_000,
        movingTimeS: 3300,
        avgSpeedMps: 3.03,
    }),
    makeItem({
        id: 's1',
        category: 'strength',
        name: 'Legs',
        startedAt: '2026-11-17T18:00:00+00:00',
        localDate: '2026-11-17',
        distanceM: null,
    }),
    makeItem({
        id: 'r0',
        name: 'Old run',
        startedAt: '2026-11-02T07:00:00+00:00',
        localDate: '2026-11-02',
        distanceM: 5000,
        movingTimeS: 1500,
        avgSpeedMps: 3.33,
    }),
]

const view = (overrides: Partial<RunProgressDTO> = {}) =>
    renderWithUrl(<RunProgressView data={data(overrides)} items={ITEMS} />)

describe('RecentActivities', () => {
    it('lists runs newest first, links to each, and leaves out other workouts', () => {
        renderWithUrl(<RecentActivities items={ITEMS} categories={['run']} />)

        const links = screen.getAllByTestId(/^recent-run-r\d$/u)
        expect(links.map((link) => link.getAttribute('href'))).toEqual([
            '/activities/r2',
            '/activities/r1',
            '/activities/r0',
        ])
        expect(screen.getByTestId('recent-run-r2')).toHaveTextContent('Long run')
        expect(screen.getByTestId('recent-run-r2')).toHaveTextContent('10.0')
        expect(screen.getByTestId('recent-run-r2')).toHaveTextContent('Wed 18 Nov')
        expect(screen.getByTestId('recent-run-r2')).toHaveAttribute('data-prefetch', 'full')
        expect(screen.queryByTestId('recent-run-s1')).toBeNull()
    })

    it('never lists a ride in the runs feed', () => {
        renderWithUrl(
            <RecentActivities
                items={[
                    ...ITEMS,
                    makeItem({ id: 'b1', category: 'ride', localDate: '2026-11-19' }),
                ]}
                categories={['run']}
            />
        )

        expect(screen.getByTestId('recent-runs')).toHaveTextContent('Recent runs')
        expect(screen.queryByTestId('recent-run-b1')).toBeNull()
    })

    it('lists rides with their speed in the activities feed, with a comparison only for runs', () => {
        renderWithUrl(
            <RecentActivities
                items={[
                    ...ITEMS,
                    makeItem({
                        id: 'b1',
                        name: 'Morning ride',
                        category: 'ride',
                        startedAt: '2026-11-19T07:00:00+00:00',
                        localDate: '2026-11-19',
                        distanceM: 62400,
                        movingTimeS: 7800,
                        avgSpeedMps: 8,
                    }),
                ]}
                categories={['run', 'ride']}
            />
        )

        expect(screen.getByTestId('recent-activities')).toHaveTextContent('Recent activities')
        expect(screen.getByTestId('recent-activity-b1')).toHaveTextContent('62.4')
        expect(screen.getByTestId('recent-activity-b1')).toHaveTextContent('28.8 km/h')
        expect(screen.getByTestId('recent-activity-r2')).toHaveTextContent('/km')

        const compare = screen.getByTestId('recent-activity-r2-compare')
        expect(compare).toHaveAttribute('href', '/activities/compare?first=r2&from=/dashboard')
        expect(compare).toHaveAttribute('aria-label', 'Compare Long run, Wed 18 Nov')
        expect(screen.getByTestId('recent-activity-r2')).not.toContainElement(compare)
        expect(screen.queryByTestId('recent-activity-b1-compare')).toBeNull()
    })

    it('hands the open tab and range to the comparison, so Back returns to them', () => {
        render(<RecentActivities items={ITEMS} categories={['run']} />, {
            wrapper: withNuqsTestingAdapter({ searchParams: '?view=run&range=3m' }),
        })

        const href = screen.getByTestId('recent-run-r2-compare').getAttribute('href') ?? ''
        const from = new URL(href, 'http://localhost').searchParams.get('from') ?? ''
        const origin = new URL(from, 'http://localhost')
        expect(origin.pathname).toBe('/dashboard')
        expect(origin.searchParams.get('view')).toBe('run')
        expect(origin.searchParams.get('range')).toBe('3m')
    })

    it('renders nothing without runs', () => {
        renderWithUrl(<RecentActivities items={[]} categories={['run']} />)

        expect(screen.queryByTestId('recent-runs')).toBeNull()
    })
})

const stepBack = (times: number) => {
    for (let step = 0; step < times; step += 1) fireEvent.click(screen.getByTestId('hero-previous'))
}

const expectFourWeeks = () =>
    expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('Last 4 weeks · 12 Oct to 8 Nov')

describe('ProgressHero', () => {
    it('opens on the last four weeks with the change from the four before', () => {
        view()

        expectFourWeeks()
        expect(screen.getByTestId('hero-value')).toHaveTextContent('60.0 km')
        expect(screen.getByTestId('hero-delta')).toHaveTextContent('+12.0 km')
        expect(screen.getByTestId('hero-change')).toHaveTextContent(
            '(+25%) vs 48.0 km, 14 Sept to 11 Oct'
        )
        expect(screen.getByTestId('hero-weekly')).toHaveTextContent(
            '15.0 km a week. Ran in 3 of 4 weeks, 4 of 4 before.'
        )
        expect(screen.getByTestId('hero-stat-distance')).toHaveTextContent('60.0 km')
        expect(screen.getByTestId('hero-stat-time')).toHaveTextContent('5h 00m')
        expect(screen.getByTestId('hero-stat-sessions')).toHaveTextContent('9')
        expect(screen.getByTestId('hero-stat-pace')).toHaveTextContent('5:00 /km')
        expect(screen.getByTestId('hero-stat-heart-rate')).toHaveTextContent('152 bpm')
        expect(screen.getByTestId('hero-next')).toBeDisabled()
        expect(screen.getByTestId('hero-previous')).toHaveAttribute(
            'aria-label',
            'This week so far'
        )
        expect(screen.queryByTestId('hero-four-weeks')).toBeNull()
    })

    it('shows the week under way apart', () => {
        view()

        expect(screen.getByTestId('hero-current-week')).toHaveTextContent(
            'This week so far: 25.0 km'
        )
    })

    it('switches every figure with the metric', () => {
        view()
        fireEvent.click(screen.getByTestId('hero-metric-time'))
        expect(screen.getByTestId('hero-metric-time')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('hero-value')).toHaveTextContent('5h 00m')
        expect(screen.getByTestId('hero-delta')).toHaveTextContent('+1h 00m')
        expect(screen.getByTestId('hero-current-week')).toHaveTextContent(
            'This week so far: 1h 40m'
        )

        fireEvent.click(screen.getByTestId('hero-metric-sessions'))
        expect(screen.getByTestId('hero-value')).toHaveTextContent('9')
        expect(screen.getByTestId('hero-delta')).toHaveTextContent('+1')
        expect(screen.getByTestId('hero-current-week')).toHaveTextContent(
            'This week so far: 3 runs'
        )
    })

    it('steps to the week under way, which has no change', () => {
        view()
        stepBack(1)

        expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('This week so far')
        expect(screen.getByTestId('hero-value')).toHaveTextContent('25.0 km')
        expect(screen.getByTestId('hero-stat-time')).toHaveTextContent('1h 40m')
        expect(screen.queryByTestId('hero-delta')).toBeNull()
        expect(screen.getByTestId('hero-next')).toHaveAttribute('aria-label', 'Last 4 weeks')
        expect(screen.getByTestId('hero-previous')).toHaveAttribute('aria-label', 'Previous week')
    })

    it('shows the heart rate of the picked week, or a dash without one', () => {
        const buckets = [...WEEKS.slice(0, -1), bucket('2026-11-09', 312, 345, 149)]
        renderWithUrl(<ProgressHero data={data({ buckets })} sport="run" />)
        stepBack(1)
        expect(screen.getByTestId('hero-stat-heart-rate')).toHaveTextContent('149 bpm')

        stepBack(1)
        expect(screen.getByTestId('hero-stat-heart-rate')).toHaveTextContent(/^-$/u)
    })

    it('compares a complete week with the one before', () => {
        view()
        stepBack(4)

        expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('Week 43 · 19 to 25 Oct')
        expect(screen.getByTestId('hero-delta')).toHaveTextContent('0.0 km')
        expect(screen.getByTestId('hero-next')).toHaveAttribute('aria-label', 'Next week')
    })

    it('says a complete week has no recorded runs', () => {
        view()
        stepBack(3)

        expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('Week 44 · 26 Oct to 1 Nov')
        expect(screen.getByTestId('hero-value')).toHaveTextContent('0.0 km')
        expect(screen.getByTestId('hero-note')).toHaveTextContent('No recorded runs')
        expect(screen.queryByTestId('hero-delta')).toBeNull()
    })

    it('cannot step before the first week, which has no previous to compare', () => {
        view()
        stepBack(5)

        expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('Week 42 · 12 to 18 Oct')
        expect(screen.getByTestId('hero-previous')).toBeDisabled()
        expect(screen.getByTestId('hero-delta')).toHaveTextContent('-')
    })

    it('goes back to the four weeks with the arrow', () => {
        view()
        stepBack(1)
        fireEvent.click(screen.getByTestId('hero-next'))

        expectFourWeeks()
    })

    it('goes back with the button and keeps the focus in the card', () => {
        view()
        stepBack(2)
        fireEvent.click(screen.getByTestId('hero-four-weeks'))

        expectFourWeeks()
        expect(screen.queryByTestId('hero-four-weeks')).toBeNull()
        expect(screen.getByTestId('hero-summary')).toHaveFocus()
    })

    it('keeps the picked week when the range grows', () => {
        const { rerender } = renderWithUrl(<ProgressHero data={data()} sport="run" />)
        stepBack(2)
        const older = ['2026-09-21', '2026-09-28', '2026-10-05'].map((start) => bucket(start, 330))
        rerender(
            <ProgressHero data={data({ range: '6m', buckets: [...older, ...WEEKS] })} sport="run" />
        )

        expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('Week 45 · 2 to 8 Nov')
    })

    it('goes back to the four weeks when the range loses the picked week', () => {
        const { rerender } = renderWithUrl(<ProgressHero data={data()} sport="run" />)
        stepBack(5)
        rerender(<ProgressHero data={data({ buckets: WEEKS.slice(1) })} sport="run" />)

        expectFourWeeks()
    })

    it('explains a short history instead of a change', () => {
        renderWithUrl(
            <ProgressHero
                data={data({ volume: { ...VOLUME, historyStartsOn: '2026-10-20' } })}
                sport="run"
            />
        )

        expect(screen.getByTestId('hero-change')).toHaveTextContent(
            'Your first run here is from 20 Oct 2026, so there are not 8 full weeks to compare yet.'
        )
        expect(screen.queryByTestId('hero-delta')).toBeNull()
    })

    it('describes the chart for screen readers', () => {
        view()
        expect(screen.getByTestId('hero-figure')).toHaveAttribute(
            'aria-label',
            'Distance per week. Last 4 weeks, 12 Oct to 8 Nov: 60.0 km, 12.0 km more than 14 Sept to 11 Oct.'
        )

        stepBack(2)
        expect(screen.getByTestId('hero-figure')).toHaveAttribute(
            'aria-label',
            'Distance per week, week 45 · 2 to 8 nov: 20.0 km.'
        )
    })

    it('names the average line only when there is one', () => {
        const average = { distanceKm: 15, movingTimeS: 4500, sessions: 2.25 }
        const withAverage = WEEKS.map((week) =>
            week.start === '2026-11-02' ? { ...week, fourWeekAverage: average } : week
        )
        const { rerender } = renderWithUrl(
            <ProgressHero data={data({ buckets: withAverage })} sport="run" />
        )
        expect(screen.getByTestId('hero-legend')).toHaveTextContent('4-week average')
        expect(screen.getByTestId('hero-legend')).toHaveTextContent('This week so far')

        rerender(<ProgressHero data={data()} sport="run" />)
        expect(screen.getByTestId('hero-legend')).not.toHaveTextContent('4-week average')
    })
})

describe('RunTypePaceCard', () => {
    it('opens the pace trend on the most run type, against the four weeks before', () => {
        view()

        expect(screen.getByTestId('pace-tab-chill')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('pace-chart-change')).toHaveTextContent(
            '0:08 faster: 5:42 /km in 5 runs in the last 4 weeks, 5:50 /km in 4 runs in the 4 before.'
        )
    })

    it('shows one run type at a time and says when it has too few runs to compare', () => {
        view()
        fireEvent.click(screen.getByTestId('pace-tab-long'))

        expect(screen.getByTestId('pace-chart-takeaway')).toHaveTextContent(
            'Long runs: average 5:21 /km over 3 months, 3 runs.'
        )
        expect(screen.getByTestId('pace-chart-change')).toHaveTextContent(
            'Not enough data to compare the last 4 weeks with the 4 before. Needs 3 long runs in each period.'
        )
    })

    it('never compares the runs without a type', () => {
        view({ runTypePaces: [{ ...CHILL_RUNS, runType: null, isComparable: false }] })

        expect(screen.getByTestId('pace-tab-none')).toHaveTextContent('No type')
        expect(screen.getByTestId('pace-chart-change')).toHaveTextContent(
            'Runs with no type can be very different, so their pace is not compared.'
        )
    })
})

describe('RunProgressView', () => {
    it('asks for a run when the range has none, and keeps the range to pick another', () => {
        renderWithUrl(
            <RunProgressView
                data={data({
                    hasSessions: false,
                    kpis: { ...data().kpis, runs: 0 },
                    buckets: [bucket('2026-11-09', null)],
                })}
                items={[]}
            />
        )

        expect(screen.getByTestId('run-progress-empty')).toHaveTextContent(
            'Upload a run to see your pace'
        )
        expect(screen.queryByTestId('progress-hero')).toBeNull()
    })

    it('says the range is empty when there are older runs', () => {
        view({ kpis: { ...data().kpis, runs: 0 }, buckets: [bucket('2026-11-09', null)] })

        expect(screen.getByTestId('run-progress-empty')).toHaveTextContent(
            'No recorded runs in the last 3 months. Pick a longer range or upload a run.'
        )
    })

    it('shows the cards in the order of a training app', () => {
        view()

        const order = ['progress-hero', 'zone-chart', 'pace-chart', 'recent-runs'].map((id) =>
            screen.getByTestId(id)
        )
        for (let index = 1; index < order.length; index += 1) {
            const before = order[index - 1]
            const after = order[index]
            expect(
                before !== undefined &&
                    after !== undefined &&
                    Boolean(
                        before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING
                    )
            ).toBe(true)
        }
    })

    it('loads the Run view without the Overview heart rate zone reference', () => {
        renderWithUrl(<RunProgressLoading />)

        expect(screen.queryByTestId('heart-rate-zones-loading')).toBeNull()
        expect(screen.getByTestId('training-intensity-takeaway-loading')).toBeInTheDocument()
        expect(screen.getByTestId('recent-activities-loading')).toHaveTextContent('Recent runs')
    })

    it('summarises the pace trend in a chart and never shows a table', () => {
        view()

        expect(screen.getByTestId('pace-chart-takeaway')).toHaveTextContent(
            'Chill runs: average 5:45 /km over 3 months, 9 runs.'
        )
        expect(screen.getByTestId('pace-chart-figure')).toHaveAttribute(
            'aria-label',
            'Chill runs: average 5:45 /km over 3 months, 9 runs.'
        )
        expect(screen.queryByTestId('pace-chart-table-toggle')).toBeNull()
    })

    it('explains the missing heart rates when the profile has no zones', () => {
        view({ zoneBounds: null, hasZoneData: false, zoneComparison: null })

        expect(screen.getByTestId('zone-chart-empty-settings')).toHaveTextContent(
            'Add your max and resting heart rate in Settings to compare your pace at the same effort.'
        )
        expect(screen.getByTestId('progress-hero')).toBeInTheDocument()
        expect(screen.getByTestId('pace-chart-figure')).toBeInTheDocument()
    })

    it('asks for a run with heart rate when there is no zone data', () => {
        view({ hasZoneData: false })

        expect(screen.getByTestId('zone-chart-empty-data')).toHaveTextContent(
            'No zone data yet. Upload a run with heart rate to compare your pace at the same effort.'
        )
    })

    it('shows one zone at a time, starting with the zone with the most minutes', () => {
        view()

        expect(screen.queryByTestId('zone-tab-1')).toBeNull()
        expect(screen.getByTestId('zone-tab-2')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('zone-tab-3')).toHaveAttribute('aria-selected', 'false')
    })

    it('opens on the recent pace in the zone against the four weeks before', () => {
        view()

        expect(screen.getByTestId('zone-effort-zone')).toHaveTextContent('Z2 · 134-147 bpm')
        expect(screen.getByTestId('zone-effort-pace')).toHaveTextContent('5:42 /km')
        expect(screen.getByTestId('zone-effort-change')).toHaveTextContent('0:08 faster')
        expect(screen.getByTestId('zone-effort-recent')).toHaveTextContent(
            '12 Oct to 8 Nov: 9 runs, 212 min'
        )
        expect(screen.getByTestId('zone-effort-previous')).toHaveTextContent(
            '14 Sept to 11 Oct: 5:50 /km, 7 runs, 168 min'
        )
        expect(screen.queryByTestId('zone-effort-minimum')).toBeNull()
        expect(screen.queryByTestId('zone-chart-takeaway')).toBeNull()
        expect(screen.getByTestId('zone-chart-figure')).toHaveAttribute(
            'aria-label',
            'Z2 pace 5:42 /km from 12 Oct to 8 Nov, 0:08 faster than 14 Sept to 11 Oct.'
        )
    })

    it('says there is not enough data instead of a pace', () => {
        view()
        fireEvent.click(screen.getByTestId('zone-tab-3'))

        expect(screen.getByTestId('zone-tab-3')).toHaveAttribute('aria-selected', 'true')
        expect(screen.queryByTestId('zone-effort-pace')).toBeNull()
        expect(screen.getByTestId('zone-effort-change')).toHaveTextContent(
            'Not enough data to compare'
        )
        expect(screen.getByTestId('zone-effort-recent')).toHaveTextContent(
            '12 Oct to 8 Nov: 1 run, 6 min'
        )
        expect(screen.getByTestId('zone-effort-previous')).toHaveTextContent(
            '14 Sept to 11 Oct: no runs in this zone'
        )
        expect(screen.getByTestId('zone-effort-minimum')).toHaveTextContent(
            'Needs 20 min and 3 runs in each period.'
        )
    })

    it('gives one line per zone under All', () => {
        view()
        fireEvent.click(screen.getByTestId('zone-tab-all'))

        expect(screen.getByTestId('zone-tab-all')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('zone-effort-periods')).toHaveTextContent(
            '12 Oct to 8 Nov against 14 Sept to 11 Oct'
        )
        expect(screen.getByTestId('zone-effort-line-2')).toHaveTextContent(
            'Z2 5:42 /km, 0:08 faster'
        )
        expect(screen.getByTestId('zone-effort-line-3')).toHaveTextContent(
            'Z3 Not enough data to compare'
        )
        expect(screen.getByTestId('zone-chart-figure')).toHaveAttribute(
            'aria-label',
            'Z2 pace 5:42 /km from 12 Oct to 8 Nov, 0:08 faster than 14 Sept to 11 Oct. Z3: not enough data to compare.'
        )
    })

    it('names what else changes the pace and the heart rates behind the zones', async () => {
        view()
        fireEvent.click(screen.getByTestId('zone-chart-info-trigger'))

        expect(await screen.findByTestId('zone-chart-info-content')).toHaveTextContent(
            'The start of a run counts too, while your heart rate is still rising, so a low zone can look faster than it is. Terrain, heat and wind can also change your pace. Zones use your current max (190) and resting (50) heart rate.'
        )
    })

    it('falls back to the zone with the most minutes when the range loses the picked one', () => {
        const { rerender } = view()
        fireEvent.click(screen.getByTestId('zone-tab-3'))
        const onlyZ2 = WEEKS.map((week) => ({ ...week, zones: zones(350, null) }))
        rerender(<RunProgressView data={data({ buckets: onlyZ2 })} items={ITEMS} />)

        expect(screen.getByTestId('zone-effort-zone')).toHaveTextContent('Z2 · 134-147 bpm')
        expect(screen.getByTestId('zone-effort-pace')).toHaveTextContent('5:42 /km')
    })

    it('leaves All when the range has a single zone left', async () => {
        const { rerender } = view()
        fireEvent.click(screen.getByTestId('zone-tab-all'))
        const onlyZ2 = WEEKS.map((week) => ({ ...week, zones: zones(350, null) }))
        rerender(<RunProgressView data={data({ buckets: onlyZ2 })} items={ITEMS} />)

        expect(screen.getByTestId('zone-tab-2')).toHaveAttribute('aria-selected', 'true')
        fireEvent.click(screen.getByTestId('zone-chart-info-trigger'))
        expect(await screen.findByTestId('zone-chart-info-content')).toHaveTextContent(
            "Markers are each week's average"
        )
    })

    it.each([
        [342, 'faster', '0:08 faster'],
        [358, 'slower', '0:08 slower'],
        [351, 'same', 'About the same'],
    ])('shows a pace of %s against 350 as %s, with its icon', (pace, direction, text) => {
        const zoneComparison = {
            ...COMPARISON,
            zones: COMPARISON.zones.map((effort) =>
                effort.zone === 2
                    ? { ...effort, recent: { ...effort.recent, paceSecPerKm: pace } }
                    : effort
            ),
        }
        view({ zoneComparison })

        expect(screen.getByTestId('zone-effort-change')).toHaveTextContent(text)
        expect(screen.getByTestId(`zone-effort-icon-${direction}`)).toBeInTheDocument()
    })

    it('shows the training intensity in the place of the average heart rate', () => {
        view({
            buckets: [
                bucket('2026-10-12', 330, 360, 158),
                bucket('2026-10-19', 325, 355, 156),
                bucket('2026-11-02', 318, 350, 154),
            ],
            intensity: {
                recent: { 1: 24, 2: 60, 3: 9, 4: 5, 5: 2 },
                previous: null,
                weeks: [
                    {
                        start: '2026-11-02',
                        from: '2026-10-12',
                        to: '2026-11-08',
                        shares: { 1: 24, 2: 60, 3: 9, 4: 5, 5: 2 },
                    },
                ],
            },
        })

        expect(screen.getByTestId('training-intensity')).toBeInTheDocument()
        expect(screen.queryByTestId('heart-rate-chart')).toBeNull()
    })
})
