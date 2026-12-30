import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { TrackDTO, TrackPoint } from '@roxcoach/bff/modules/training/types/progress'
import type { RunRouteMapProps } from '@/modules/activity/components/run-route-map'
import { RideRouteSection } from '@/modules/activity/components/ride-route-section'

const mocks = vi.hoisted(() => ({ toastError: vi.fn() }))

vi.mock('sonner', () => ({ toast: { error: mocks.toastError } }))

// 6 km in 41 points every 20 s: 150 m per point at 7.5 m/s, with GPS and heart rate.
const point = (index: number, positioned: boolean): TrackPoint => [
    index * 20,
    index * 150,
    positioned ? 41.5 + index * 0.001 : null,
    positioned ? -8.78 : null,
    120 + (index % 8),
    7.5,
]

const track = (positioned = true): TrackDTO => ({
    stepS: 5,
    points: Array.from({ length: 41 }, (_, index) => point(index, positioned)),
})

const mapRender = vi.fn<(props: RunRouteMapProps) => void>()

const lastMapProps = () => mapRender.mock.lastCall?.[0]

function FakeMap(props: RunRouteMapProps) {
    mapRender(props)
    return (
        <div data-testid="run-route-map">
            <button type="button" data-testid="fake-map-fail" onClick={props.onError} />
        </div>
    )
}

const renderSection = (value: TrackDTO | null) =>
    render(<RideRouteSection track={value} avgSpeedMps={7.9} avgHr={124} MapComponent={FakeMap} />)

describe('RideRouteSection', () => {
    beforeEach(() => {
        mapRender.mockReset()
        mocks.toastError.mockReset()
    })

    it('shows the full route map and the speed chart, with no split highlight', () => {
        renderSection(track())

        expect(screen.getByTestId('ride-route-section')).toBeInTheDocument()
        expect(screen.getByTestId('run-route-map')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart-speed-line')).toBeInTheDocument()
        expect(screen.queryByTestId('run-splits')).not.toBeInTheDocument()
        expect(lastMapProps()?.coordinates).toHaveLength(41)
        expect(lastMapProps()?.highlightIndices).toEqual([])
        expect(screen.getByTestId('run-track-chart-avg-speed')).toHaveTextContent('28.4 km/h')
    })

    it('shows the chart but no map for a ride without GPS', () => {
        renderSection(track(false))

        expect(screen.queryByTestId('run-route-map')).not.toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart')).toBeInTheDocument()
    })

    it('renders nothing without a track', () => {
        renderSection(null)

        expect(screen.queryByTestId('ride-route-section')).not.toBeInTheDocument()
    })

    it('moves the map dot with the chart cursor', () => {
        renderSection(track())

        fireEvent.keyDown(screen.getByTestId('run-track-chart-plot'), { key: 'ArrowRight' })

        expect(lastMapProps()?.dotIndex).toBe(0)
    })

    it('toasts and hides the map when it fails to load', () => {
        renderSection(track())

        fireEvent.click(screen.getByTestId('fake-map-fail'))

        expect(mocks.toastError).toHaveBeenCalledWith('Could not load the map.', { id: 'run-map' })
        expect(screen.queryByTestId('run-route-map')).not.toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart')).toBeInTheDocument()
    })
})
