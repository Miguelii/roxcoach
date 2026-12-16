import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import {
    DEFAULT_WEEKLY_GOALS,
    type WeeklyGoals,
} from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { RideBucketDTO } from '@roxcoach/bff/modules/training/types/progress'
import { stubMatchMedia } from '@/modules/compare-runs/__tests__/stub-match-media'
import { BikeHero, BikeHeroLoading } from '@/modules/dashboard/triathlon/bike-hero'

const bucket = (start: string, overrides: Partial<RideBucketDTO> = {}): RideBucketDTO => ({
    start,
    distanceM: 0,
    movingTimeS: 0,
    rides: 0,
    ...overrides,
})

const BUCKETS = [
    bucket('2026-11-09', { distanceM: 100000, rides: 2 }),
    bucket('2026-11-16', { distanceM: 130000, rides: 3 }),
    bucket('2026-11-23', { distanceM: 90000, rides: 2 }),
    bucket('2026-11-30', { distanceM: 42000, movingTimeS: 5400, rides: 1 }),
]

const GOALS: WeeklyGoals = { ...DEFAULT_WEEKLY_GOALS, weeklyRideDistanceM: 120000 }

const renderHero = (goals: WeeklyGoals | undefined, buckets = BUCKETS) =>
    render(<BikeHero buckets={buckets} goals={goals} />, { wrapper: withNuqsTestingAdapter() })

beforeEach(() => {
    stubMatchMedia()
})

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('BikeHero', () => {
    it('shows this week on the bike against its goal', () => {
        renderHero(GOALS)

        expect(screen.getByTestId('bike-hero-value')).toHaveTextContent('42.0 km')
        expect(screen.getByTestId('bike-hero-goal')).toHaveTextContent('of 120 km')
        expect(screen.getByTestId('bike-hero-delta')).toHaveTextContent('48.0 km')
        expect(screen.getByTestId('bike-goal-label')).toHaveTextContent('Goal 120 km')
        expect(screen.getByTestId('bike-weeks-at-goal')).toHaveTextContent('1 of 3 weeks at goal')
        expect(screen.getByTestId('bike-goal-footnote')).toHaveTextContent(
            'Against your current weekly goal'
        )
        expect(screen.getByTestId('bike-stat-time')).toHaveTextContent('1h 30m')
        expect(screen.getByTestId('bike-stat-count')).toHaveTextContent('1')
        expect(screen.getByTestId('bike-stat-speed')).toHaveTextContent('28.0 km/h')
        expect(screen.getByTestId('bike-hero-range-12m')).toHaveAttribute('aria-selected', 'true')
    })

    it('links to the goals page without a bike goal', () => {
        renderHero({ ...GOALS, weeklyRideDistanceM: null })

        expect(screen.queryByTestId('bike-goal-label')).toBeNull()
        expect(screen.queryByTestId('bike-weeks-at-goal')).toBeNull()
        expect(screen.queryByTestId('bike-hero-goal')).toBeNull()
        expect(screen.getByTestId('bike-set-goal-link')).toHaveAttribute('href', '/goals')
    })

    it('shows neither a goal nor the set goal link while the goals load', () => {
        renderHero(undefined)

        expect(screen.queryByTestId('bike-goal-label')).toBeNull()
        expect(screen.queryByTestId('bike-set-goal-link')).toBeNull()
    })

    it('counts a week that reads as the goal as a week at goal', () => {
        renderHero(GOALS, [
            bucket('2026-11-23', { distanceM: 119960, rides: 3 }),
            bucket('2026-11-30', { distanceM: 5000, rides: 1 }),
        ])
        fireEvent.click(screen.getByTestId('hero-previous'))

        expect(screen.getByTestId('bike-hero-value')).toHaveTextContent('120.0 km')
        expect(screen.getByTestId('bike-weeks-at-goal')).toHaveTextContent('1 of 1 weeks at goal')
    })

    it('asks for a ride when the range has none, and keeps the range to pick another', () => {
        renderHero(GOALS, [bucket('2026-11-23'), bucket('2026-11-30')])

        expect(screen.getByTestId('bike-empty')).toHaveTextContent(
            'Upload a ride to see your training.'
        )
        expect(screen.queryByTestId('bike-hero-value')).toBeNull()
        expect(screen.getByTestId('bike-hero-range-6m')).toBeInTheDocument()
    })
})

describe('BikeHeroLoading', () => {
    it('draws the range and the labels without values', () => {
        render(<BikeHeroLoading />, { wrapper: withNuqsTestingAdapter() })

        expect(screen.getByTestId('bike-hero-loading')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('bike-hero-loading')).toHaveTextContent('Avg speed')
        expect(screen.getByTestId('bike-hero-range-12m')).toBeInTheDocument()
        expect(screen.queryByTestId('bike-hero-value')).toBeNull()
    })
})
