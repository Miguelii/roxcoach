import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ActivityView } from '@/modules/activity/components/activity-view'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { HrSeriesDTO } from '@roxcoach/bff/modules/training/types/progress'
import { makeActivity, makeLap } from '@/modules/calendar/__fixtures__/fixtures'

const SERIES: HrSeriesDTO = {
    stepS: 5,
    points: [
        [0, 120],
        [5, 150],
        [10, 158],
    ],
}
const BOUNDS = zoneBoundsBpm({ maxHr: 190, restingHr: 50 })
const FREE = makeActivity({
    category: 'other',
    name: 'training',
    distanceM: 0,
    movingTimeS: 1017,
    elapsedTimeS: 1017,
    avgHr: 140,
    maxHr: 158,
    calories: 212,
})
const ONE_LAP = [makeLap({ lapIndex: 0, distanceM: 0, movingTimeS: 1017, avgHr: 140 })]

describe('ActivityView free activity', () => {
    it('shows heart rate metrics without pace or an empty distance', () => {
        render(
            <ActivityView
                activity={FREE}
                laps={ONE_LAP}
                strengthSets={[]}
                hrSeries={SERIES}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.getByTestId('metric-time-value')).toHaveTextContent('16m')
        expect(screen.getByTestId('metric-avg-hr-value')).toHaveTextContent('140 bpm')
        expect(screen.getByTestId('metric-max-hr-value')).toHaveTextContent('158 bpm')
        expect(screen.getByTestId('metric-calories-value')).toHaveTextContent('212 kcal')
        expect(screen.queryByTestId('metric-distance-value')).toBeNull()
        expect(screen.queryByTestId('metric-pace-value')).toBeNull()
    })

    it('shows the heart rate chart and the zones instead of a single lap', () => {
        render(
            <ActivityView
                activity={FREE}
                laps={ONE_LAP}
                strengthSets={[]}
                hrSeries={SERIES}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.getByTestId('hr-section')).toHaveTextContent('Heart rate')
        expect(screen.getByTestId('hr-chart')).toBeInTheDocument()
        expect(screen.getByTestId('hr-zones')).toBeInTheDocument()
        expect(screen.queryByTestId('laps-table')).toBeNull()
    })

    it('shows the distance of a free activity that covered at least 100 m, still without pace', () => {
        render(
            <ActivityView
                activity={{ ...FREE, distanceM: 2500 }}
                laps={[]}
                strengthSets={[]}
                hrSeries={SERIES}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.getByTestId('metric-distance-value')).toHaveTextContent('2.5 km')
        expect(screen.queryByTestId('metric-pace-value')).toBeNull()
    })

    it('keeps two or more laps without the distance and pace columns when none has a distance', () => {
        render(
            <ActivityView
                activity={FREE}
                laps={[
                    makeLap({ lapIndex: 0, distanceM: 0, movingTimeS: 500, avgHr: 135 }),
                    makeLap({ lapIndex: 1, distanceM: null, movingTimeS: 517, avgHr: 145 }),
                ]}
                strengthSets={[]}
                hrSeries={SERIES}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.getByTestId('laps-table')).toBeInTheDocument()
        expect(screen.getByTestId('lap-0-time')).toHaveTextContent('8:20')
        expect(screen.getByTestId('lap-0-hr')).toHaveTextContent('135 bpm')
        expect(screen.queryByTestId('lap-0-segment')).toBeNull()
        expect(screen.queryByTestId('lap-0-pace')).toBeNull()
    })

    it('shows only the metrics when no series is stored', () => {
        render(
            <ActivityView
                activity={FREE}
                laps={ONE_LAP}
                strengthSets={[]}
                hrSeries={null}
                hrZoneBounds={null}
            />
        )

        expect(screen.getByTestId('metric-avg-hr-value')).toBeInTheDocument()
        expect(screen.queryByTestId('hr-chart')).toBeNull()
        expect(screen.queryByTestId('hr-zones')).toBeNull()
        expect(screen.queryByTestId('laps-table')).toBeNull()
    })

    it('shows no chart for a series without points', () => {
        render(
            <ActivityView
                activity={FREE}
                laps={[]}
                strengthSets={[]}
                hrSeries={{ stepS: 5, points: [] }}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.queryByTestId('hr-section')).toBeNull()
        expect(screen.queryByTestId('hr-zones')).toBeNull()
    })

    it('keeps the chart and points to Settings when the zones are unknown', () => {
        render(
            <ActivityView
                activity={FREE}
                laps={[]}
                strengthSets={[]}
                hrSeries={SERIES}
                hrZoneBounds={null}
            />
        )

        expect(screen.getByTestId('hr-chart')).toBeInTheDocument()
        expect(screen.getByTestId('hr-zones-empty')).toBeInTheDocument()
    })

    it('does not show the heart rate section for a run', () => {
        render(
            <ActivityView
                activity={makeActivity()}
                laps={[]}
                strengthSets={[]}
                hrSeries={SERIES}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.queryByTestId('hr-section')).toBeNull()
    })
})
