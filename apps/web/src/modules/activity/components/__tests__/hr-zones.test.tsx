import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { HrSeriesDTO } from '@roxcoach/bff/modules/training/types/progress'
import { timeInZones } from '@/modules/activity/utils/hr.utils'
import { HrZones } from '@/modules/activity/components/hr-zones'

const BOUNDS = zoneBoundsBpm({ maxHr: 190, restingHr: 50 })
const SERIES: HrSeriesDTO = {
    stepS: 5,
    points: [
        [0, 120],
        [5, 150],
        [10, 150],
        [15, 200],
    ],
}

describe('HrZones', () => {
    it('shows the time and the share of every zone, the hardest first', () => {
        render(<HrZones zoneTimes={timeInZones(SERIES, BOUNDS ?? [])} />)

        expect(screen.getByTestId('hr-zones')).toHaveTextContent('Time in zones')
        expect(screen.getByTestId('hr-zone-3-time')).toHaveTextContent('0:10')
        expect(screen.getByTestId('hr-zone-3-share')).toHaveTextContent('50%')
        expect(screen.getByTestId('hr-zone-5-share')).toHaveTextContent('25%')
        expect(screen.getByTestId('hr-zone-2-share')).toHaveTextContent('0%')
        expect(screen.getByTestId('hr-zone-4-label')).toHaveTextContent('Z4 Threshold')
        const rows = screen.getAllByTestId(/^hr-zone-\d-label$/u)
        expect(rows.map((row) => row.dataset.testid)).toEqual([
            'hr-zone-5-label',
            'hr-zone-4-label',
            'hr-zone-3-label',
            'hr-zone-2-label',
            'hr-zone-1-label',
        ])
    })

    it('sizes each bar by its share', () => {
        render(<HrZones zoneTimes={timeInZones(SERIES, BOUNDS ?? [])} />)

        expect(screen.getByTestId('hr-zone-3-bar')).toHaveStyle({ width: '50%' })
    })

    it('points to Settings when the zones are unknown', () => {
        render(<HrZones zoneTimes={null} />)

        expect(screen.getByTestId('hr-zones-empty')).toHaveTextContent(
            'Add your max and resting heart rate in Settings to see zones.'
        )
        expect(screen.getByTestId('hr-zones-settings-link')).toHaveAttribute('href', '/settings')
        expect(screen.queryByTestId('hr-zone-1-time')).toBeNull()
    })
})
