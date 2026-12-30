import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { HeartRateZonesCard } from '@/modules/dashboard-progress/components/shared/heart-rate-zones-card'

describe('HeartRateZonesCard', () => {
    it('shows profile-specific ranges and explains the Karvonen calculation', () => {
        render(<HeartRateZonesCard zoneBounds={zoneBoundsBpm({ maxHr: 190, restingHr: 50 })} />)

        for (const [zone, name, range] of [
            [1, 'Recovery', '0-133 bpm'],
            [2, 'Easy', '134-147 bpm'],
            [3, 'Moderate', '148-161 bpm'],
            [4, 'Threshold', '162-175 bpm'],
            [5, 'Maximum', '176+ bpm'],
        ] as const) {
            expect(screen.getByTestId(`heart-rate-zone-${zone}`)).toHaveTextContent(`Z${zone}`)
            expect(screen.getByTestId(`heart-rate-zone-${zone}-name`).textContent).toBe(name)
            expect(screen.getByTestId(`heart-rate-zone-${zone}-range`).textContent).toBe(range)
        }
        expect(screen.getByTestId('heart-rate-zones-method')).toHaveTextContent('Karvonen')
        expect(screen.getByTestId('heart-rate-zones-method')).toHaveTextContent(
            'heart rate reserve'
        )
        expect(screen.getByTestId('heart-rate-zones-method')).toHaveTextContent(
            '60%, 70%, 80% and 90%'
        )
        expect(screen.getByTestId('heart-rate-zones-method')).toHaveTextContent(
            'rounded to the nearest bpm'
        )
        expect(screen.getByTestId('heart-rate-zones-method')).toHaveTextContent(
            'Z1 includes everything below the Z2 floor'
        )
        expect(screen.getByTestId('heart-rate-zones-method')).toHaveTextContent(
            'Z5 has no upper limit'
        )
    })

    it('keeps the calculation folded behind a labelled toggle', () => {
        render(<HeartRateZonesCard zoneBounds={zoneBoundsBpm({ maxHr: 190, restingHr: 50 })} />)

        expect(screen.getByTestId('heart-rate-zones-method-toggle')).toHaveTextContent(
            'How your zones are calculated'
        )
        expect(screen.getByTestId('heart-rate-zones-method')).not.toBeVisible()
    })

    it('links to Settings instead of showing ranges when profile heart rates are unavailable', () => {
        render(<HeartRateZonesCard zoneBounds={null} />)

        expect(screen.getByTestId('heart-rate-zones-empty-settings')).toHaveTextContent(
            'Add your max and resting heart rate in Settings to see your personal heart rate zones.'
        )
        expect(screen.getByTestId('heart-rate-zones-settings')).toHaveAttribute('href', '/settings')
        expect(screen.queryByTestId('heart-rate-zone-1')).toBeNull()
    })
})
