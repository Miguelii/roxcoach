import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { TrackDTO, TrackPoint } from '@roxcoach/bff/modules/training/types/progress'
import { RunRouteSection } from '@/modules/activity/components/run-route-section'
import type { RunRouteMapProps } from '@/modules/activity/components/run-route-map'
import { makeLap } from '@/modules/calendar/__fixtures__/fixtures'

const mocks = vi.hoisted(() => ({ toastError: vi.fn() }))

vi.mock('sonner', () => ({ toast: { error: mocks.toastError } }))

// 3 km in 60 points every 5 s: 50 m per point, with GPS, heart rate and speed.
const point = (index: number, positioned: boolean): TrackPoint => [
    index * 5,
    index * 50,
    positioned ? 38.71 + index * 0.0004 : null,
    positioned ? -9.13 : null,
    140 + (index % 10),
    3 + (index % 3) * 0.2,
]

const track = (positioned = true): TrackDTO => ({
    stepS: 5,
    points: Array.from({ length: 61 }, (_, index) => point(index, positioned)),
})

const LAPS = [
    makeLap({ lapIndex: 1, distanceM: 1000, movingTimeS: 300, avgHr: 142 }),
    makeLap({ lapIndex: 2, distanceM: 1000, movingTimeS: 290, avgHr: 145 }),
    makeLap({ lapIndex: 3, distanceM: 1000, movingTimeS: 280, avgHr: 148 }),
]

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
    render(
        <RunRouteSection
            track={value}
            laps={LAPS}
            avgSpeedMps={3.4}
            avgHr={145}
            MapComponent={FakeMap}
        />
    )

describe('RunRouteSection', () => {
    beforeEach(() => {
        mapRender.mockReset()
        mocks.toastError.mockReset()
    })

    it('shows the map, the splits and the track chart instead of the per kilometre charts', () => {
        renderSection(track())

        expect(screen.getByTestId('run-route-map')).toBeInTheDocument()
        expect(screen.getByTestId('run-splits')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart')).toBeInTheDocument()
        expect(screen.queryByTestId('run-pace-chart')).not.toBeInTheDocument()
        expect(screen.queryByTestId('run-hr-chart')).not.toBeInTheDocument()
        expect(lastMapProps()?.coordinates).toHaveLength(61)
    })

    it('shows no map for a run without GPS but keeps the splits and the chart', () => {
        renderSection(track(false))

        expect(screen.queryByTestId('run-route-map')).not.toBeInTheDocument()
        expect(screen.getByTestId('run-splits')).toBeInTheDocument()
        expect(screen.getByTestId('run-track-chart')).toBeInTheDocument()
    })

    it('falls back to the per kilometre charts without a track', () => {
        renderSection(null)

        expect(screen.queryByTestId('run-route-map')).not.toBeInTheDocument()
        expect(screen.queryByTestId('run-track-chart')).not.toBeInTheDocument()
        expect(screen.getByTestId('run-splits')).toBeInTheDocument()
        expect(screen.getByTestId('run-pace-chart')).toBeInTheDocument()
    })

    it('highlights the kilometre of the split under the pointer on the map', () => {
        renderSection(track())

        fireEvent.pointerEnter(screen.getByTestId('split-2'))
        expect(lastMapProps()?.highlightIndices).toEqual(
            Array.from({ length: 21 }, (_, offset) => 20 + offset)
        )
        expect(screen.getByTestId('split-2')).toHaveAttribute('data-highlighted', 'true')

        fireEvent.pointerLeave(screen.getByTestId('split-2'))
        expect(lastMapProps()?.highlightIndices).toEqual([])
    })

    it('moves the map dot with the chart cursor', () => {
        renderSection(track())

        fireEvent.keyDown(screen.getByTestId('run-track-chart-plot'), { key: 'ArrowRight' })

        expect(lastMapProps()?.dotIndex).toBe(0)
        expect(screen.getByTestId('run-track-chart-tooltip')).toBeInTheDocument()
    })

    it('toasts and hides the map when it fails to load', () => {
        renderSection(track())

        fireEvent.click(screen.getByTestId('fake-map-fail'))

        expect(mocks.toastError).toHaveBeenCalledWith('Could not load the map.', { id: 'run-map' })
        expect(screen.queryByTestId('run-route-map')).not.toBeInTheDocument()
        expect(screen.getByTestId('run-splits')).toBeInTheDocument()
    })

    it('passes the averages to the chart', () => {
        renderSection(track())

        expect(screen.getByTestId('run-track-chart-avg-pace')).toHaveTextContent('4:54 /km')
        expect(screen.getByTestId('run-track-chart-avg-hr')).toHaveTextContent('145 bpm')
    })
})
