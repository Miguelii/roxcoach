import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { HrSeriesPoint } from '@roxcoach/bff/modules/training/types/progress'
import { HrTimeChart } from '@/modules/activity/components/hr-time-chart'

type Rect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

const BOUNDS = zoneBoundsBpm({ maxHr: 190, restingHr: 50 })
const RECT: Rect = { left: 0, top: 0, width: 640, height: 250 }

// Every 5 s from 0 to `endS`, rising from 120 to 170 bpm.
const steady = (endS: number): HrSeriesPoint[] =>
    Array.from({ length: endS / 5 + 1 }, (_, i): HrSeriesPoint => [
        i * 5,
        120 + Math.round((50 * i * 5) / endS),
    ])

const renderChart = (points: HrSeriesPoint[], zoneBounds = BOUNDS) =>
    render(
        <HrTimeChart
            series={{ stepS: 5, points }}
            zoneBounds={zoneBounds}
            avgBpm={140}
            peakBpm={158}
        />
    )

describe('HrTimeChart', () => {
    it('renders nothing with fewer than 2 points', () => {
        renderChart([[0, 120]])

        expect(screen.queryByTestId('hr-chart')).toBeNull()
    })

    it('labels the chart with the duration, the average and the peak', () => {
        renderChart(steady(1015))

        expect(screen.getByTestId('hr-chart')).toHaveAttribute(
            'aria-label',
            'Heart rate over 17 minutes, average 140 bpm, peak 158 bpm'
        )
    })

    it('draws one piece per gap-separated run of points', () => {
        renderChart([
            [0, 120],
            [5, 125],
            [30, 130],
            [35, 128],
        ])

        expect(screen.getByTestId('hr-chart-piece-0')).toBeInTheDocument()
        expect(screen.getByTestId('hr-chart-piece-1')).toBeInTheDocument()
        expect(screen.queryByTestId('hr-chart-piece-2')).toBeNull()
    })

    it('draws labelled zone bands only when the zones are known', () => {
        const { unmount } = renderChart(steady(600))

        expect(screen.getByTestId('hr-chart-band-label-3')).toHaveTextContent('Z3')

        unmount()
        renderChart(steady(600), null)
        expect(screen.queryByTestId('hr-chart-band-3')).toBeNull()
    })

    it('labels only the zone bands tall enough to hold a label', () => {
        renderChart([
            [0, 80],
            [5, 172],
        ])

        expect(screen.getByTestId('hr-chart-band-5')).toBeInTheDocument()
        expect(screen.queryByTestId('hr-chart-band-label-5')).toBeNull()
        expect(screen.getByTestId('hr-chart-band-label-3')).toHaveTextContent('Z3')
    })

    it('labels the time axis with hours past an hour', () => {
        renderChart(steady(3900))

        const labels = screen
            .getAllByTestId(/^hr-chart-tick-x-/u)
            .map((tick) => tick.textContent ?? '')
        expect(labels.some((label) => /^1:\d{2}:\d{2}$/u.test(label))).toBe(true)
    })

    it('shows the heart rate, the time and the zone of the point under the pointer', () => {
        renderChart([
            [0, 120],
            [5, 150],
            [10, 160],
        ])
        const svg = screen.getByTestId('hr-chart')
        // SAFETY: the chart only reads left and width of the rectangle.
        svg.getBoundingClientRect = () => ({ ...RECT }) as DOMRect

        fireEvent.pointerMove(svg, { clientX: 640, clientY: 100, pointerType: 'mouse' })

        const tooltip = screen.getByTestId('hr-chart-tooltip')
        expect(tooltip).toHaveTextContent('160 bpm')
        expect(tooltip).toHaveTextContent('0:10')
        expect(tooltip).toHaveTextContent('Z3 Moderate')
    })
})
