import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { PersonalBestDTO } from '@roxcoach/bff/modules/training/types/progress'
import { PersonalBestsChart } from '@/modules/dashboard/personal-bests/personal-bests-chart'

const ITEM: PersonalBestDTO = {
    distance: '5k',
    best: { timeS: 1338, date: '2026-10-18', kind: 'race', activityId: 'run-race' },
    goal: null,
    previousBestS: 1422,
    points: [
        {
            timeS: 1450,
            date: '2026-09-20',
            kind: 'segment',
            activityId: 'run-a',
            isNewBest: false,
        },
        {
            timeS: 1338,
            date: '2026-10-18',
            kind: 'race',
            activityId: 'run-race',
            isNewBest: true,
        },
    ],
}

const SIZE = { width: 600, height: 260 }

beforeAll(() => {
    vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
    }))
})

const renderChart = () =>
    render(<PersonalBestsChart item={ITEM} from="2025-12-01" to="2026-12-01" size={SIZE} />)

const readout = () => screen.getByTestId('personal-bests-readout')

describe('PersonalBestsChart', () => {
    it('shows no result until a point is picked', () => {
        renderChart()

        expect(readout()).toBeEmptyDOMElement()
    })

    it('shows the time, date and kind of a tapped point', () => {
        renderChart()

        fireEvent.click(screen.getByTestId('personal-bests-point-1'))

        expect(readout()).toHaveTextContent(/^18 Oct 2026, 22:18, Race result$/u)
    })

    it('shows a focused point and clears it on blur', () => {
        renderChart()
        const point = screen.getByTestId('personal-bests-point-0')

        fireEvent.focus(point)
        expect(readout()).toHaveTextContent(/^20 Sept? 2026, 24:10, Other run$/u)

        expect(screen.getByTestId('personal-bests-point-0')).toBe(point)

        fireEvent.blur(point)
        expect(readout()).toBeEmptyDOMElement()
    })

    it('gives every point a 44 px tap area', () => {
        renderChart()

        const hit = screen.getByTestId('personal-bests-hit-0')
        expect(hit).toHaveAttribute('r', '22')

        fireEvent.click(hit)
        expect(readout()).toHaveTextContent('24:10')
    })
})
