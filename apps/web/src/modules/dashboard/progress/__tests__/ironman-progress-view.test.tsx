import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import {
    DEFAULT_WEEKLY_GOALS,
    type WeeklyGoals,
} from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { TriathlonBucketDTO } from '@roxcoach/bff/modules/training/types/progress'
import { makeItem } from '@/modules/calendar/__tests__/fixtures'
import {
    IronmanProgressLoading,
    IronmanProgressView,
} from '@/modules/dashboard/progress/ironman-progress-view'

const renderWithUrl = (ui: ReactElement) => render(ui, { wrapper: withNuqsTestingAdapter() })

const bucket = (
    start: string,
    overrides: Partial<TriathlonBucketDTO> = {}
): TriathlonBucketDTO => ({
    start,
    runDistanceM: 0,
    runMovingTimeS: 0,
    runs: 0,
    rideDistanceM: 0,
    rideMovingTimeS: 0,
    rides: 0,
    strengthSessions: 0,
    ...overrides,
})

const BUCKETS = [
    bucket('2026-11-09', {
        runDistanceM: 40000,
        runs: 4,
        rideDistanceM: 100000,
        rides: 2,
        strengthSessions: 2,
    }),
    bucket('2026-11-16', {
        runDistanceM: 20000,
        runs: 2,
        rideDistanceM: 130000,
        rides: 3,
        strengthSessions: 1,
    }),
    bucket('2026-11-23', {
        runDistanceM: 45000,
        runs: 4,
        rideDistanceM: 90000,
        rides: 2,
        strengthSessions: 2,
    }),
    bucket('2026-11-30', {
        runDistanceM: 10000,
        runMovingTimeS: 3000,
        runs: 1,
        rideDistanceM: 42000,
        rideMovingTimeS: 5400,
        rides: 1,
        strengthSessions: 1,
    }),
]

const GOALS: WeeklyGoals = {
    ...DEFAULT_WEEKLY_GOALS,
    weeklyRunDistanceM: 40000,
    weeklyRideDistanceM: 120000,
    strengthSessionsPerWeek: 2,
}

const renderView = (goals: WeeklyGoals | undefined = GOALS, buckets = BUCKETS) =>
    renderWithUrl(
        <IronmanProgressView data={{ buckets, nextRace: null }} goals={goals} items={[]} />
    )

describe('IronmanProgressView', () => {
    it('opens on the run tab with this week against the run goal', () => {
        renderView()

        expect(screen.getByTestId('ironman-sport-run')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('ironman-hero-value')).toHaveTextContent('10.0 km')
        expect(screen.getByTestId('ironman-hero-goal')).toHaveTextContent('of 40 km')
        expect(screen.getByTestId('ironman-goal-label')).toHaveTextContent('Goal 40 km')
        expect(screen.getByTestId('ironman-weeks-at-goal')).toHaveTextContent(
            '2 of 3 weeks at goal'
        )
        expect(screen.getByTestId('ironman-goal-footnote')).toHaveTextContent(
            'Against your current weekly goal'
        )
        expect(screen.getByTestId('ironman-stat-count')).toHaveTextContent('1')
        expect(screen.getByTestId('ironman-hero-range-12m')).toHaveAttribute(
            'aria-selected',
            'true'
        )
    })

    it('shows the bike week and its goal on the bike tab', () => {
        renderView()
        fireEvent.click(screen.getByTestId('ironman-sport-ride'))

        expect(screen.getByTestId('ironman-hero-value')).toHaveTextContent('42.0 km')
        expect(screen.getByTestId('ironman-goal-label')).toHaveTextContent('Goal 120 km')
        expect(screen.getByTestId('ironman-weeks-at-goal')).toHaveTextContent(
            '1 of 3 weeks at goal'
        )
    })

    it('shows sessions on the strength tab', () => {
        renderView()
        fireEvent.click(screen.getByTestId('ironman-sport-strength'))

        expect(screen.getByTestId('ironman-hero-value')).toHaveTextContent('1')
        expect(screen.getByTestId('ironman-hero-goal')).toHaveTextContent('of 2 sessions')
        expect(screen.getByTestId('ironman-goal-label')).toHaveTextContent('Goal 2 sessions')
    })

    it('links to the goals page when the sport has no goal', () => {
        renderView({ ...GOALS, weeklyRideDistanceM: null })
        fireEvent.click(screen.getByTestId('ironman-sport-ride'))

        expect(screen.queryByTestId('ironman-goal-label')).toBeNull()
        expect(screen.queryByTestId('ironman-weeks-at-goal')).toBeNull()
        expect(screen.queryByTestId('ironman-hero-goal')).toBeNull()
        expect(screen.getByTestId('ironman-set-goal-link')).toHaveAttribute('href', '/goals')
    })

    it('shows neither a goal nor the set goal link while the goals load', () => {
        renderWithUrl(
            <IronmanProgressView
                data={{ buckets: BUCKETS, nextRace: null }}
                goals={undefined}
                items={[]}
            />
        )

        expect(screen.queryByTestId('ironman-goal-label')).toBeNull()
        expect(screen.queryByTestId('ironman-set-goal-link')).toBeNull()
    })

    it('counts a week that reads as the goal as a week at goal', () => {
        renderView({ ...GOALS, weeklyRunDistanceM: 40000 }, [
            bucket('2026-11-23', { runDistanceM: 39960, runs: 3 }),
            bucket('2026-11-30', { runDistanceM: 5000, runs: 1 }),
        ])
        fireEvent.click(screen.getByTestId('hero-previous'))

        expect(screen.getByTestId('ironman-hero-value')).toHaveTextContent('40.0 km')
        expect(screen.getByTestId('ironman-weeks-at-goal')).toHaveTextContent(
            '1 of 1 weeks at goal'
        )
    })

    it('asks for a run or a ride when the range has neither', () => {
        renderView(GOALS, [bucket('2026-11-23'), bucket('2026-11-30', { strengthSessions: 1 })])

        expect(screen.getByTestId('ironman-empty')).toHaveTextContent(
            'Upload a run or a ride to see your training'
        )
        fireEvent.click(screen.getByTestId('ironman-sport-strength'))
        expect(screen.getByTestId('ironman-hero-value')).toHaveTextContent('1')
    })

    it('asks to sync Lyfta when the range has no strength session', () => {
        renderView(GOALS, [bucket('2026-11-30', { runDistanceM: 5000, runs: 1 })])
        fireEvent.click(screen.getByTestId('ironman-sport-strength'))

        expect(screen.getByTestId('ironman-empty')).toHaveTextContent(
            'Sync Lyfta to see your strength sessions'
        )
        expect(screen.getByTestId('ironman-empty-link')).toHaveAttribute('href', '/integrations')
    })

    it('shows the next multisport race first, with its goal and type and no pace', () => {
        renderWithUrl(
            <IronmanProgressView
                data={{
                    buckets: BUCKETS,
                    nextRace: {
                        raceId: 'race-1',
                        name: 'IRONMAN 70.3 Portugal',
                        raceType: 'ironman',
                        raceDate: '2027-03-21',
                        daysLeft: 109,
                        targetTimeS: 21600,
                        priority: 'A',
                        racePaceSPerKm: null,
                    },
                }}
                goals={GOALS}
                items={[]}
            />
        )

        expect(screen.getByTestId('race-banner-name')).toHaveTextContent('IRONMAN 70.3 Portugal')
        expect(screen.getByTestId('race-banner-days')).toHaveTextContent('109 days to go')
        expect(screen.getByTestId('race-banner-goal')).toHaveTextContent('6:00:00')
        expect(screen.getByTestId('race-banner-type')).toHaveTextContent('Ironman')
        expect(screen.queryByTestId('race-banner-pace')).toBeNull()
    })

    it('shows the pace and not the type for a running race', () => {
        renderWithUrl(
            <IronmanProgressView
                data={{
                    buckets: BUCKETS,
                    nextRace: {
                        raceId: 'r',
                        name: '10K',
                        raceType: 'running',
                        raceDate: '2027-03-21',
                        daysLeft: 10,
                        targetTimeS: 2400,
                        priority: 'A',
                        racePaceSPerKm: 240,
                    },
                }}
                goals={GOALS}
                items={[]}
            />
        )

        expect(screen.getByTestId('race-banner-pace')).toHaveTextContent('4:00')
        expect(screen.queryByTestId('race-banner-type')).toBeNull()
    })

    it('shows no race banner without a multisport race', () => {
        renderView()

        expect(screen.queryByTestId('race-banner')).toBeNull()
    })

    it('lists runs and rides in the recent activities', () => {
        renderWithUrl(
            <IronmanProgressView
                data={{ buckets: BUCKETS, nextRace: null }}
                goals={GOALS}
                items={[
                    makeItem({ id: 'b1', category: 'ride', distanceM: 40000, avgSpeedMps: 8 }),
                    makeItem({ id: 's1', category: 'strength' }),
                ]}
            />
        )

        expect(screen.getByTestId('recent-activity-b1')).toHaveTextContent('28.8 km/h')
        expect(screen.getByTestId('recent-activity-b1-kind')).toHaveTextContent('Ride')
        expect(screen.getByTestId('recent-activity-b1-kind')).toHaveAttribute('data-tone', 'green')
        expect(screen.queryByTestId('recent-activity-s1')).toBeNull()
    })
})

describe('IronmanProgressLoading', () => {
    it('draws the headline with its tabs and no values', () => {
        renderWithUrl(<IronmanProgressLoading />)

        expect(screen.getByTestId('ironman-progress-loading')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('ironman-sport-run')).toBeInTheDocument()
        expect(screen.getByTestId('ironman-hero-range-12m')).toBeInTheDocument()
        expect(screen.queryByTestId('ironman-hero-value')).toBeNull()
        expect(screen.getByTestId('recent-activities-loading')).toHaveTextContent(
            'Recent activities'
        )
    })
})
