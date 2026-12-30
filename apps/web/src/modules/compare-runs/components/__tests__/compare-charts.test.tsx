import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { TrackDTO } from '@roxcoach/bff/modules/training/types/progress'
import { CompareCharts, type ChartedRun } from '@/modules/compare-runs/components/compare-charts'

type TrackOptions = { hr?: number | null; speedAt?: (index: number) => number }

const trackOf = (
    totalKm: number,
    { hr = 150, speedAt = () => 3 }: TrackOptions = {}
): TrackDTO => ({
    stepS: 30,
    points: Array.from({ length: Math.round(totalKm * 10) + 1 }, (_, index) => [
        index * 33,
        index * 100,
        null,
        null,
        hr,
        speedAt(index),
    ]),
})

const FIRST: ChartedRun = { track: trackOf(8.2), avgPaceSPerKm: 324, avgHr: 148 }
const SECOND: ChartedRun = {
    track: trackOf(7, { hr: 156, speedAt: () => 2.9 }),
    avgPaceSPerKm: 336,
    avgHr: 156,
}

const renderCharts = (first = FIRST, second = SECOND) =>
    render(
        <CompareCharts
            first={first}
            second={second}
            dates={{ first: '13 Dec', second: '12 Nov' }}
            names={{ first: 'Easy run Monsanto', second: 'Evening run' }}
        />
    )

const strokeDashes = (testId: string) =>
    [...screen.getByTestId(testId).children].map((path) => path.getAttribute('stroke-dasharray'))

const pressRight = (times: number) => {
    const plot = screen.getByTestId('compare-chart-pace-plot')
    for (let pressed = 0; pressed < times; pressed += 1)
        fireEvent.keyDown(plot, { key: 'ArrowRight' })
}

describe('CompareCharts', () => {
    it('draws the first run solid and the second dashed in both charts', () => {
        renderCharts()

        expect(strokeDashes('compare-chart-pace-first-line')).toEqual([null])
        expect(strokeDashes('compare-chart-hr-first-line')).toEqual([null])
        expect(strokeDashes('compare-chart-pace-second-line')).toEqual([expect.any(String)])
        expect(strokeDashes('compare-chart-hr-second-line')).toEqual([expect.any(String)])
    })

    it('names the runs in the legend and in the summary for screen readers', () => {
        renderCharts()

        expect(screen.getByTestId('compare-chart-pace-legend')).toHaveTextContent('13 Dec12 Nov')
        expect(screen.getByTestId('compare-chart-pace-plot')).toHaveAttribute(
            'aria-label',
            'Pace over the distance. 13 Dec average 5:24 /km, 12 Nov average 5:36 /km.'
        )
        expect(screen.getByTestId('compare-chart-hr-plot')).toHaveAttribute(
            'aria-label',
            'Heart rate over the distance. 13 Dec average 148 bpm, 12 Nov average 156 bpm.'
        )
    })

    it('moves one cursor over both charts with the arrow keys', () => {
        renderCharts()
        expect(screen.queryByTestId('compare-chart-pace-tooltip')).toBeNull()

        pressRight(1)

        expect(screen.getByTestId('compare-chart-pace-tooltip-distance')).toHaveTextContent(
            '0.1 km'
        )
        expect(screen.getByTestId('compare-chart-pace-tooltip-first')).toHaveTextContent(
            '13 Dec 5:33 /km'
        )
        expect(screen.getByTestId('compare-chart-hr-tooltip-second')).toHaveTextContent(
            '12 Nov 156 bpm'
        )
    })

    it('starts at the end of the longer run with the left arrow and stops there', () => {
        renderCharts()
        const plot = screen.getByTestId('compare-chart-pace-plot')

        fireEvent.keyDown(plot, { key: 'ArrowLeft' })
        expect(screen.getByTestId('compare-chart-pace-tooltip-distance')).toHaveTextContent(
            '8.2 km'
        )

        fireEvent.keyDown(plot, { key: 'ArrowRight' })
        expect(screen.getByTestId('compare-chart-pace-tooltip-distance')).toHaveTextContent(
            '8.2 km'
        )
    })

    it('reads a dash for a run that ended before the cursor', () => {
        renderCharts()

        pressRight(75)

        expect(screen.getByTestId('compare-chart-pace-tooltip-distance')).toHaveTextContent(
            '7.5 km'
        )
        expect(screen.getByTestId('compare-chart-pace-tooltip-first')).toHaveTextContent('5:33 /km')
        expect(screen.getByTestId('compare-chart-pace-tooltip-second')).toHaveTextContent(
            /^12 Nov -$/u
        )
    })

    it('reads a dash inside a gap of the track', () => {
        const track = trackOf(8.2)
        const points = track.points.map((point, index) =>
            index === 1 ? point.with(4, null) : point
        )
        // SAFETY: only the heart rate of one point changed, to null.
        renderCharts({ ...FIRST, track: { ...track, points: points as TrackDTO['points'] } })

        pressRight(1)

        expect(screen.getByTestId('compare-chart-hr-tooltip-first')).toHaveTextContent(
            /^13 Dec -$/u
        )
    })

    it('keeps the pace labels apart when one run slows to a walk', () => {
        renderCharts({
            ...FIRST,
            track: trackOf(8.2, { speedAt: (index) => (index < 40 ? 4 : 1.4) }),
        })

        expect(screen.getAllByTestId('compare-chart-pace-tick').length).toBeLessThanOrEqual(10)
    })

    it('says which run has no track', () => {
        renderCharts(FIRST, { ...SECOND, track: null })

        expect(screen.getByTestId('compare-chart-pace-unavailable')).toHaveTextContent(
            'Pace over the distance is unavailable for Evening run.'
        )
        expect(screen.getByTestId('compare-chart-hr-unavailable')).toHaveTextContent(
            'Heart rate over the distance is unavailable for Evening run.'
        )
        expect(screen.queryByTestId('compare-chart-pace-plot')).toBeNull()
    })

    it('draws no chart for a run that recorded no distance', () => {
        const still = trackOf(7)
        // SAFETY: only the distance of each point changed, to zero.
        const points = still.points.map((point) => point.with(1, 0)) as TrackDTO['points']
        renderCharts(FIRST, { ...SECOND, track: { ...still, points } })

        expect(screen.getByTestId('compare-chart-hr-unavailable')).toHaveTextContent(
            'Heart rate over the distance is unavailable for Evening run.'
        )
    })

    it('says when neither run has a track', () => {
        renderCharts({ ...FIRST, track: null }, { ...SECOND, track: null })

        expect(screen.getByTestId('compare-chart-pace-unavailable')).toHaveTextContent(
            'Pace over the distance is unavailable for both runs.'
        )
    })

    it('keeps the pace chart when only the heart rate is missing', () => {
        renderCharts(FIRST, { ...SECOND, track: trackOf(7, { hr: null }), avgHr: null })

        expect(screen.getByTestId('compare-chart-pace-plot')).toBeInTheDocument()
        expect(screen.getByTestId('compare-chart-hr-unavailable')).toHaveTextContent(
            'Heart rate over the distance is unavailable for Evening run.'
        )
    })
})
