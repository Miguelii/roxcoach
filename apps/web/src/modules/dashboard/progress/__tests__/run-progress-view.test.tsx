/* oxlint-disable max-lines -- one suite per module, one case per behavior */
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type {
    RunBucketDTO,
    RunProgressDTO,
    RunVolumeDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { makeItem } from '@/modules/calendar/__tests__/fixtures'
import { RecentActivities } from '@/modules/dashboard/progress/recent-activities'
import { RunProgressView } from '@/modules/dashboard/progress/run-progress-view'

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
    runs: pace === null ? 0 : 3,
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
        runs: 9,
        weeksWithRuns: 3,
    },
    previous: {
        from: '2026-09-14',
        to: '2026-10-11',
        distanceKm: 48,
        movingTimeS: 14_400,
        runs: 8,
        weeksWithRuns: 4,
    },
    historyStartsOn: null,
}

const data = (overrides: Partial<RunProgressDTO> = {}): RunProgressDTO => ({
    range: '3m',
    granularity: 'week',
    buckets: WEEKS,
    zoneBounds: zoneBoundsBpm({ maxHr: 190, restingHr: 50 }),
    hasZoneData: true,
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

describe('ProgressHero', () => {
    it('opens on this week with its distance, the change from last week and the stats', () => {
        view()

        expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('This week')
        expect(screen.getByTestId('hero-value')).toHaveTextContent('25.0 km')
        expect(screen.getByTestId('hero-delta')).toHaveTextContent('+5.0 km')
        expect(screen.getByTestId('hero-stat-time')).toHaveTextContent('1h 40m')
        expect(screen.getByTestId('hero-stat-runs')).toHaveTextContent('3')
        expect(screen.getByTestId('hero-stat-pace')).toHaveTextContent('5:12 /km')
        expect(screen.getByTestId('hero-next')).toBeDisabled()
    })

    it('steps back to an earlier week and forward again', () => {
        view()
        fireEvent.click(screen.getByTestId('hero-previous'))

        expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('Week 45 · 2 to 8 Nov')
        expect(screen.getByTestId('hero-value')).toHaveTextContent('20.0 km')
        expect(screen.getByTestId('hero-next')).not.toBeDisabled()
        fireEvent.click(screen.getByTestId('hero-next'))
        expect(screen.getByTestId('hero-eyebrow')).toHaveTextContent('This week')
    })

    it('cannot step before the first week, which has no previous to compare', () => {
        view()
        for (let step = 0; step < 4; step += 1) fireEvent.click(screen.getByTestId('hero-previous'))

        expect(screen.getByTestId('hero-previous')).toBeDisabled()
        expect(screen.getByTestId('hero-delta')).toHaveTextContent('-')
    })

    it('switches the headline to time and to runs', () => {
        view()
        fireEvent.click(screen.getByTestId('hero-metric-time'))
        expect(screen.getByTestId('hero-value')).toHaveTextContent('1h 40m')
        expect(screen.getByTestId('hero-metric-time')).toHaveAttribute('aria-selected', 'true')

        fireEvent.click(screen.getByTestId('hero-metric-runs'))
        expect(screen.getByTestId('hero-value')).toHaveTextContent('3')
    })

    it('describes the chart for screen readers', () => {
        view()

        expect(screen.getByTestId('hero-figure')).toHaveAttribute(
            'aria-label',
            'Distance per week, this week: 25.0 km.'
        )
    })
})

describe('RunProgressView', () => {
    it('asks for a run when the range has none, and keeps the range to pick another', () => {
        renderWithUrl(
            <RunProgressView
                data={data({
                    kpis: { ...data().kpis, runs: 0 },
                    buckets: [bucket('2026-11-09', null)],
                })}
                items={[]}
            />
        )

        expect(screen.getByTestId('run-progress-empty')).toHaveTextContent(
            'Upload a run to see your pace'
        )
        expect(screen.getByTestId('run-progress-empty-range-6m')).toBeInTheDocument()
        expect(screen.queryByTestId('progress-hero')).toBeNull()
    })

    it('puts a range control on the headline and on every chart', () => {
        view()

        for (const id of ['progress-hero', 'pace-chart', 'zone-chart'])
            expect(screen.getByTestId(`${id}-range-12m`)).toHaveAttribute('aria-selected', 'true')
    })

    it('shows the cards in the order of a training app', () => {
        view()

        const order = ['progress-hero', 'pace-chart', 'zone-chart', 'recent-runs'].map((id) =>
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

    it('summarises the pace trend in a chart and never shows a table', () => {
        view()

        expect(screen.getByTestId('pace-chart-takeaway')).toHaveTextContent(
            'Average pace improved from 5:30 /km to 5:12 /km over 3 months.'
        )
        expect(screen.getByTestId('pace-chart-figure')).toHaveAttribute(
            'aria-label',
            'Average pace improved from 5:30 /km to 5:12 /km over 3 months.'
        )
        expect(screen.queryByTestId('pace-chart-table-toggle')).toBeNull()
    })

    it('explains the missing heart rates when the profile has no zones', () => {
        view({ zoneBounds: null, hasZoneData: false })

        expect(screen.getByTestId('zone-chart-empty-settings')).toHaveTextContent(
            'Add your max and resting heart rate in Settings to see zones.'
        )
    })

    it('asks for a run with heart rate when there is no zone data', () => {
        view({ hasZoneData: false })

        expect(screen.getByTestId('zone-chart-empty-data')).toHaveTextContent(
            'No zone data yet. Upload a run with heart rate.'
        )
    })

    it('shows one zone at a time, starting with the zone with the most minutes', () => {
        view()

        expect(screen.queryByTestId('zone-tab-1')).toBeNull()
        expect(screen.getByTestId('zone-tab-2')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('zone-tab-3')).toHaveAttribute('aria-selected', 'false')
        expect(screen.getByTestId('zone-chart-takeaway')).toHaveTextContent(
            'Z2 pace 5:50 /km, 0:05 faster than in October.'
        )
        expect(screen.getByTestId('zone-chart-figure')).toHaveAttribute(
            'aria-label',
            'Z2 pace 5:50 /km, 0:05 faster than in October.'
        )
    })

    it('switches the chart and the takeaway to the picked zone', () => {
        view()
        fireEvent.click(screen.getByTestId('zone-tab-3'))

        expect(screen.getByTestId('zone-tab-3')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('zone-chart-takeaway')).toHaveTextContent(
            'Z3 pace 5:20 /km, 0:05 faster than in October.'
        )
    })

    it('shows every zone together under All', () => {
        view()
        fireEvent.click(screen.getByTestId('zone-tab-all'))

        expect(screen.getByTestId('zone-tab-all')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('zone-chart-takeaway')).toHaveTextContent(
            'The trend of every zone. Pick one to see its weekly points.'
        )
        expect(screen.getByTestId('zone-chart-figure')).toHaveAttribute(
            'aria-label',
            'Z2 pace 5:50 /km, 0:05 faster than in October. Z3 pace 5:20 /km, 0:05 faster than in October.'
        )
    })

    it('shows the average heart rate chart only when some run has a heart rate', () => {
        const { unmount } = view()
        expect(screen.queryByTestId('heart-rate-chart')).toBeNull()
        unmount()

        view({
            buckets: [
                bucket('2026-10-12', 330, 360, 158),
                bucket('2026-10-19', 325, 355, 156),
                bucket('2026-11-02', 318, 350, 154),
            ],
        })
        expect(screen.getByTestId('heart-rate-chart-takeaway')).toHaveTextContent(
            'From 158 bpm to 154 bpm, weighted by time.'
        )
        expect(screen.getByTestId('heart-rate-chart-figure')).toBeInTheDocument()
    })
})
