import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import { makeRideProgress } from '@/modules/dashboard-progress/__fixtures__/fixtures'
import {
    ProgressHero,
    ProgressHeroLoading,
} from '@/modules/dashboard-progress/components/shared/progress-hero'

const renderHero = () =>
    render(<ProgressHero data={makeRideProgress()} sport="ride" />, {
        wrapper: withNuqsTestingAdapter(),
    })

describe('ProgressHero of the rides', () => {
    it('says how the last four weeks on the bike went, with the average speed', () => {
        renderHero()

        expect(screen.getByTestId('hero-value')).toHaveTextContent('171.0 km')
        expect(screen.getByTestId('hero-weekly')).toHaveTextContent('Rode in 3 of 4 weeks')
        expect(screen.getByTestId('hero-metric-sessions')).toHaveTextContent('Rides')
        expect(screen.getByTestId('hero-stats')).toHaveTextContent('Rides6')
        expect(screen.getByTestId('hero-stat-speed')).toHaveTextContent('21.4 km/h')
        expect(screen.getByTestId('hero-stat-heart-rate')).toHaveTextContent('131 bpm')
        expect(screen.queryByTestId('hero-stat-pace')).toBeNull()
        expect(screen.getByTestId('progress-hero')).not.toHaveTextContent(/\bruns?\b/iu)
    })

    it('says a picked week without rides has none', () => {
        renderHero()
        for (let step = 0; step < 3; step += 1) fireEvent.click(screen.getByTestId('hero-previous'))

        expect(screen.getByTestId('hero-note')).toHaveTextContent('No recorded rides')
        expect(screen.getByTestId('hero-stat-speed')).toHaveTextContent('-')
    })

    it('loads with the same labels', () => {
        render(<ProgressHeroLoading sport="ride" />, { wrapper: withNuqsTestingAdapter() })

        expect(screen.getByTestId('hero-metric-sessions')).toHaveTextContent('Rides')
        expect(screen.getByTestId('hero-stats')).toHaveTextContent('Avg speed')
    })
})
