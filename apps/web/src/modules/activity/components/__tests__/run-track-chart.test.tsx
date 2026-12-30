import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { RunTrackChart } from '@/modules/activity/components/run-track-chart'
import type { TrackSeriesPoint } from '@/modules/activity/utils/track.utils'

// 9 km, one point every 0.5 km; the point at index 8 is 4.0 km at 17:24, 4:35 /km and 128 bpm.
const SERIES: TrackSeriesPoint[] = Array.from({ length: 19 }, (_, index) => ({
    index,
    km: index * 0.5,
    offsetS: index === 8 ? 1044 : index * 130,
    paceSPerKm: index === 8 ? 275 : 260 + (index % 3) * 10,
    hr: index === 8 ? 128 : 130 + index,
    speedKmh: null,
}))

const renderChart = (overrides: Partial<Parameters<typeof RunTrackChart>[0]> = {}) => {
    const onCursorChange = vi.fn()
    render(
        <RunTrackChart
            series={SERIES}
            avgPaceSPerKm={270}
            avgHr={138}
            cursorIndex={null}
            onCursorChange={onCursorChange}
            {...overrides}
        />
    )
    return { onCursorChange }
}

describe('RunTrackChart', () => {
    it('draws both series with a switch and the average under each', () => {
        renderChart()

        expect(screen.getByTestId('run-track-chart-pace-line')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-hr-line')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-pace-switch')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-hr-switch')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-avg-pace')).toHaveTextContent('4:30 /km')
        expect(screen.getByTestId('run-track-chart-avg-hr')).toHaveTextContent('138 bpm')
    })

    it('hides a series when its switch is turned off and keeps the last one on', () => {
        renderChart()

        fireEvent.click(screen.getByTestId('run-track-chart-pace-switch'))

        expect(screen.queryByTestId('run-track-chart-pace-line')).not.toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-hr-line')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-hr-switch')).toHaveAttribute('data-disabled')
    })

    it('shows only pace for a run without heart rate', () => {
        renderChart({ series: SERIES.map((point) => ({ ...point, hr: null })), avgHr: null })

        expect(screen.getByTestId('run-track-chart-pace-line')).toBeInTheDocument()
        expect(screen.queryByTestId('run-track-chart-hr-line')).not.toBeInTheDocument()
        expect(screen.queryByTestId('run-track-chart-hr-switch')).not.toBeInTheDocument()
        expect(screen.queryByTestId('run-track-chart-avg-hr')).not.toBeInTheDocument()
    })

    it('renders nothing without pace and heart rate', () => {
        renderChart({
            series: SERIES.map((point) => ({ ...point, hr: null, paceSPerKm: null })),
        })

        expect(screen.queryByTestId('run-track-chart')).not.toBeInTheDocument()
    })

    it('shows time, distance, pace and heart rate at the cursor', () => {
        renderChart({ cursorIndex: 8 })

        expect(screen.getByTestId('run-track-chart-tooltip-time')).toHaveTextContent('17:24')
        expect(screen.getByTestId('run-track-chart-tooltip-distance')).toHaveTextContent('4.0 km')
        expect(screen.getByTestId('run-track-chart-tooltip-pace')).toHaveTextContent('4:35 /km')
        expect(screen.getByTestId('run-track-chart-tooltip-hr')).toHaveTextContent('128 bpm')
    })

    it('has no tooltip without a cursor', () => {
        renderChart()

        expect(screen.queryByTestId('run-track-chart-tooltip')).not.toBeInTheDocument()
    })

    it('moves the cursor to the next point with the right arrow', () => {
        const { onCursorChange } = renderChart({ cursorIndex: 8 })

        fireEvent.keyDown(screen.getByTestId('run-track-chart-plot'), { key: 'ArrowRight' })

        expect(onCursorChange).toHaveBeenCalledWith(9)
    })

    it('moves the cursor to the previous point with the left arrow', () => {
        const { onCursorChange } = renderChart({ cursorIndex: 8 })

        fireEvent.keyDown(screen.getByTestId('run-track-chart-plot'), { key: 'ArrowLeft' })

        expect(onCursorChange).toHaveBeenCalledWith(7)
    })

    it('points at the nearest point under the pointer and clears on leave', () => {
        const { onCursorChange } = renderChart()
        const plot = screen.getByTestId('run-track-chart-plot')
        vi.spyOn(plot, 'getBoundingClientRect').mockReturnValue(
            DOMRect.fromRect({ x: 0, y: 0, width: 640, height: 250 })
        )

        fireEvent.pointerMove(plot, { clientX: 52 + (536 * 4) / 9 })
        expect(onCursorChange).toHaveBeenLastCalledWith(8)

        fireEvent.pointerLeave(plot, { pointerType: 'mouse' })
        expect(onCursorChange).toHaveBeenLastCalledWith(null)
    })
})
