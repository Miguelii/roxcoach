import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import type { IntensityDTO } from '@roxcoach/bff/modules/training/types/progress'
import { ZONE_STYLES } from '@/lib/constants'
import { TrainingIntensityCard } from '@/modules/dashboard-progress/components/run/training-intensity-card'

const INTENSITY: IntensityDTO = {
    recent: { 1: 24, 2: 60, 3: 9, 4: 5, 5: 2 },
    previous: { 1: 16, 2: 60, 3: 14, 4: 8, 5: 2 },
    weeks: [
        { start: '2026-11-02', from: '2026-10-12', to: '2026-11-08', shares: null },
        {
            start: '2026-11-09',
            from: '2026-10-19',
            to: '2026-11-15',
            shares: { 1: 24, 2: 60, 3: 9, 4: 5, 5: 2 },
        },
    ],
}

const card = (intensity: IntensityDTO | null) =>
    render(<TrainingIntensityCard intensity={intensity} />, { wrapper: withNuqsTestingAdapter() })

const expectText = (testId: string, parts: string[]) => {
    for (const part of parts) expect(screen.getByTestId(testId)).toHaveTextContent(part)
}

describe('TrainingIntensityCard', () => {
    it('shows the share of each intensity against the four weeks before', () => {
        card(INTENSITY)

        expectText('training-intensity-takeaway', ['Last 4 weeks against the 4 before'])
        expectText('training-intensity-easy', ['Easy', 'Z1-Z2', '84%', '76% before'])
        expectText('training-intensity-moderate', ['Moderate', 'Z3', '9%', '14% before'])
        expectText('training-intensity-hard', ['Hard', 'Z4-Z5', '7%', '10% before'])
        expect(screen.getByTestId('training-intensity-figure')).toHaveAttribute(
            'aria-label',
            'Last 4 weeks: 84% easy, 9% moderate, 7% hard.'
        )
    })

    it('explains the chart in the info beside the title', async () => {
        card(INTENSITY)
        fireEvent.click(screen.getByTestId('training-intensity-info-trigger'))

        expect(await screen.findByTestId('training-intensity-info-content')).toHaveTextContent(
            'Each bar is that week and the three before it. The dashed line marks 80% easy, a common rule of thumb. Runs without heart rate are left out.'
        )
    })

    it('marks each intensity with the colors of its zones', () => {
        card(INTENSITY)

        for (const zone of [1, 2, 3, 4, 5] as const)
            expect(
                screen.getByTestId(`training-intensity-swatch-${zone}`).style.backgroundColor
            ).toBe(ZONE_STYLES[zone].color)
    })

    it('shows an intensity without any time as 0%', () => {
        card({ ...INTENSITY, recent: { 1: 40, 2: 60, 3: 0, 4: 0, 5: 0 } })

        expect(screen.getByTestId('training-intensity-hard-share').textContent).toBe('0%')
    })

    it('leaves out the comparison without enough data in the four weeks before', () => {
        card({ ...INTENSITY, previous: null })

        expect(screen.getByTestId('training-intensity-takeaway').textContent).toBe('Last 4 weeks')
        expect(screen.queryByTestId('training-intensity-easy-before')).toBeNull()
    })

    it('says what is missing in the last four weeks and keeps the chart', () => {
        card({ ...INTENSITY, recent: null })

        expectText('training-intensity-not-enough', [
            'Not enough data to compare. Needs 20 min and 3 runs in each period.',
        ])
        expect(screen.queryByTestId('training-intensity-easy')).toBeNull()
        expect(screen.getByTestId('training-intensity-figure')).toHaveAttribute(
            'aria-label',
            'Share of easy, moderate and hard running time per week.'
        )
    })

    it.each([
        ['zones', null],
        ['any bar', { ...INTENSITY, weeks: INTENSITY.weeks.slice(0, 1) }],
    ])('renders nothing without %s', (_, intensity) => {
        card(intensity)

        expect(screen.queryByTestId('training-intensity')).toBeNull()
    })
})
