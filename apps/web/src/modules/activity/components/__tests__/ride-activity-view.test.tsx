import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { HrHistogram, TrackDTO } from '@roxcoach/bff/modules/training/types/progress'
import { ActivityView } from '@/modules/activity/components/activity-view'
import { makeActivity, makeLap } from '@/modules/calendar/__fixtures__/fixtures'

const RIDE = makeActivity({
    category: 'ride',
    name: 'Morning ride',
    distanceM: 24900,
    movingTimeS: 3150,
    avgSpeedMps: 7.9,
    elevationGainM: 311.6,
    avgHr: 124,
    maxHr: 150,
})

const TRACK: TrackDTO = {
    stepS: 5,
    points: [
        [0, 0, 41.5, -8.78, 120, 7.2],
        [5, 40, 41.5004, -8.78, 122, 9.75],
        [10, 80, 41.5008, -8.78, 125, 8.1],
    ],
}

const HISTOGRAM: HrHistogram = { v: 1, bins: [[124, 600, 4500]] }

const ZONES = [
    { zone: 1 as const, fromBpm: 0, toBpm: 125 },
    { zone: 2 as const, fromBpm: 126, toBpm: 156 },
    { zone: 3 as const, fromBpm: 157, toBpm: 172 },
    { zone: 4 as const, fromBpm: 173, toBpm: 187 },
    { zone: 5 as const, fromBpm: 188, toBpm: null },
]

const renderRide = (track: TrackDTO | null = TRACK) =>
    render(
        <ActivityView
            activity={RIDE}
            laps={[makeLap({ lapIndex: 1, distanceM: 1000, movingTimeS: 130 })]}
            strengthSets={[]}
            track={track}
            hrHistogram={HISTOGRAM}
            hrZoneBounds={ZONES}
        />
    )

describe('ActivityView for a ride', () => {
    it('shows speed, max speed and elevation gain instead of pace', () => {
        renderRide()

        expect(screen.getByTestId('metric-avg-speed-value')).toHaveTextContent('28.4 km/h')
        expect(screen.getByTestId('metric-max-speed-value')).toHaveTextContent('35.1 km/h')
        expect(screen.getByTestId('metric-elevation-gain-value')).toHaveTextContent('312 m')
        expect(screen.queryByTestId('metric-pace-value')).toBeNull()
        expect(screen.queryByTestId('metric-fastest-split-value')).toBeNull()
    })

    it('shows the route section and the zones, and no laps or splits', () => {
        renderRide()

        expect(screen.getByTestId('ride-route-section')).toBeInTheDocument()
        expect(screen.getByTestId('hr-zones')).toBeInTheDocument()
        expect(screen.queryByTestId('laps-table')).toBeNull()
        expect(screen.queryByTestId('run-splits')).toBeNull()
    })

    it('omits the max speed without a track', () => {
        renderRide(null)

        expect(screen.queryByTestId('metric-max-speed-value')).toBeNull()
        expect(screen.queryByTestId('ride-route-section')).toBeNull()
    })
})
