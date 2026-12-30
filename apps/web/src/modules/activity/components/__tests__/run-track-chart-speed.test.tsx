import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { RunTrackChart } from '@/modules/activity/components/run-track-chart'
import type { TrackSeriesPoint } from '@/modules/activity/utils/track.utils'

// A 20 km ride, one point per km; the point at index 3 is 3 km at 28.8 km/h and 130 bpm.
const SERIES: TrackSeriesPoint[] = Array.from({ length: 21 }, (_, index) => ({
    index,
    km: index,
    offsetS: index * 125,
    paceSPerKm: null,
    hr: index === 3 ? 130 : 120 + index,
    speedKmh: index === 3 ? 28.8 : 25 + (index % 4),
}))

const renderChart = () =>
    render(
        <RunTrackChart
            measure="speed"
            series={SERIES}
            avgPaceSPerKm={null}
            avgSpeedMps={7.9}
            avgHr={128}
            cursorIndex={null}
            onCursorChange={vi.fn()}
        />
    )

describe('RunTrackChart with speed', () => {
    it('draws speed and heart rate instead of pace', () => {
        renderChart()

        expect(screen.getByTestId('run-track-chart-speed-line')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-hr-line')).toBeInTheDocument()
        expect(screen.queryByTestId('run-track-chart-pace-line')).not.toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-speed-switch')).toBeInTheDocument()
    })

    it('shows the average speed in km/h', () => {
        renderChart()

        expect(screen.getByTestId('run-track-chart-avg-speed')).toHaveTextContent('28.4 km/h')
        expect(screen.getByTestId('run-track-chart-avg-hr')).toHaveTextContent('128 bpm')
    })

    it('labels the speed in the tooltip', () => {
        const { rerender } = renderChart()
        rerender(
            <RunTrackChart
                measure="speed"
                series={SERIES}
                avgPaceSPerKm={null}
                avgSpeedMps={7.9}
                avgHr={128}
                cursorIndex={3}
                onCursorChange={vi.fn()}
            />
        )

        expect(screen.getByTestId('run-track-chart-tooltip-speed')).toHaveTextContent(
            'Speed 28.8 km/h'
        )
        expect(screen.queryByTestId('run-track-chart-tooltip-pace')).not.toBeInTheDocument()
    })

    it('hides speed with its switch and keeps heart rate', () => {
        renderChart()

        fireEvent.click(screen.getByTestId('run-track-chart-speed-switch'))

        expect(screen.queryByTestId('run-track-chart-speed-line')).not.toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-hr-line')).toBeInTheDocument()
    })
})
