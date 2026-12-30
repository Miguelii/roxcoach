import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import type { SportProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { makeRideProgress } from '@/modules/dashboard-progress/__fixtures__/fixtures'
import {
    RideProgressLoading,
    RideProgressView,
} from '@/modules/dashboard-progress/components/ride/ride-progress-view'

const view = (overrides: Partial<SportProgressDTO> = {}) =>
    render(<RideProgressView data={makeRideProgress(overrides)} items={[]} />, {
        wrapper: withNuqsTestingAdapter({ searchParams: '?range=3m' }),
    })

const NO_RIDES = { totals: { distanceKm: 0, movingTimeS: 0, sessions: 0 } }

describe('RideProgressView', () => {
    it('summarises the speed of the range', () => {
        view()

        const summary = 'Average speed 21.2 km/h over 12 months, easy and hard rides together.'
        expect(screen.getByTestId('speed-chart')).toHaveTextContent('Average speed')
        expect(screen.getByTestId('speed-chart-takeaway')).toHaveTextContent(summary)
        expect(screen.getByTestId('speed-chart-figure')).toHaveAttribute('aria-label', summary)
    })

    it('summarises the heart rate and has no card without one', () => {
        const { unmount } = view()
        expect(screen.getByTestId('heart-rate-chart-takeaway')).toHaveTextContent(
            'From 128 bpm to 130 bpm, weighted by time.'
        )
        unmount()

        view({
            buckets: makeRideProgress().buckets.map((week) => ({ ...week, avgHrBpm: null })),
        })
        expect(screen.queryByTestId('heart-rate-chart')).toBeNull()
        expect(screen.getByTestId('speed-chart')).toBeInTheDocument()
    })

    it('reserves the place of every card while it loads', () => {
        render(<RideProgressLoading />, { wrapper: withNuqsTestingAdapter() })

        expect(screen.getByTestId('progress-hero-loading')).toBeInTheDocument()
        expect(screen.getByTestId('speed-chart-takeaway-loading')).toBeInTheDocument()
        expect(screen.getByTestId('heart-rate-chart-takeaway-loading')).toBeInTheDocument()
        expect(screen.getByTestId('recent-activities-loading')).toHaveTextContent('Recent rides')
    })

    it('asks for a ride when there is none', () => {
        const { unmount } = view({ ...NO_RIDES, hasSessions: false })
        expect(screen.getByTestId('ride-progress-empty')).toHaveTextContent(
            'Upload a ride to see your speed.'
        )
        expect(screen.queryByTestId('progress-hero')).toBeNull()
        unmount()

        view({ ...NO_RIDES, range: '3m' })
        expect(screen.getByTestId('ride-progress-empty')).toHaveTextContent(
            'No recorded rides in the last 3 months. Pick a longer range or upload a ride.'
        )
    })
})
