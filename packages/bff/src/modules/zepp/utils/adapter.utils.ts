import type { HrSample } from '@roxcoach/bff/modules/training/types/progress'
import { ZEPP_RIDE_SPORT_TYPE } from '@roxcoach/bff/modules/zepp/constants'
import type {
    AdaptedActivity,
    ZeppRunDetail,
    ZeppRunSummary,
} from '@roxcoach/bff/modules/zepp/types'
import { buildZeppLaps } from '@roxcoach/bff/modules/zepp/utils/laps.utils'
import { decodeZeppRoute } from '@roxcoach/bff/modules/zepp/utils/route.utils'
import {
    decodeAbsoluteSeries,
    decodeDeltaSeries,
} from '@roxcoach/bff/modules/zepp/utils/series.utils'

const CENTIMETRES_PER_METRE = 100

// The value of the latest point at or before the offset; `cursor` only moves forward.
function carryForward<T>(
    points: { offsetS: number; value: T }[],
    offsetS: number,
    cursor: { index: number }
): T | null {
    while (points[cursor.index + 1] !== undefined && points[cursor.index + 1]!.offsetS <= offsetS) {
        cursor.index += 1
    }
    const point = points[cursor.index]
    return point !== undefined && point.offsetS <= offsetS ? point.value : null
}

// The timeline is the cumulative distance series; heart rate, speed and position are read at each of
// its points.
function buildSamples(summary: ZeppRunSummary, detail: ZeppRunDetail): HrSample[] {
    const distance = decodeAbsoluteSeries(detail.distance)
    const heartRate = decodeDeltaSeries(detail.heartRate)
    const speed = decodeAbsoluteSeries(detail.speed)
    const route = decodeZeppRoute(detail.route, detail.routeTime).map((point) => ({
        offsetS: point.offsetS,
        value: point.position,
    }))
    const heartCursor = { index: 0 }
    const speedCursor = { index: 0 }
    const routeCursor = { index: 0 }
    const trackMs = Number(summary.trackId) * 1000

    return distance.map((point) => ({
        t: trackMs + point.offsetS * 1000,
        hr: carryForward(heartRate, point.offsetS, heartCursor),
        distanceM: point.value / CENTIMETRES_PER_METRE,
        speedMps: carryForward(speed, point.offsetS, speedCursor),
        position: carryForward(route, point.offsetS, routeCursor),
    }))
}

export function adaptZeppActivity(summary: ZeppRunSummary, detail: ZeppRunDetail): AdaptedActivity {
    const trackS = Number(summary.trackId)
    const isRide = summary.sportType === ZEPP_RIDE_SPORT_TYPE
    return {
        startedAt: new Date(trackS * 1000).toISOString(),
        sportType: isRide ? 'cycling' : 'running',
        category: isRide ? 'ride' : 'run',
        name: summary.sportTitle ?? (isRide ? 'Ride' : 'Run'),
        distanceM: summary.distanceM,
        movingTimeS: summary.movingTimeS,
        // Includes the pauses and the lead-in the watch counts before the first sample.
        elapsedTimeS: summary.endTimeS - trackS,
        elevationGainM: null,
        avgHr: summary.avgHrBpm === null ? null : Math.round(summary.avgHrBpm),
        maxHr: summary.maxHrBpm,
        avgSpeedMps: summary.movingTimeS > 0 ? summary.distanceM / summary.movingTimeS : null,
        calories: summary.calories,
        noteText: null,
        laps: buildZeppLaps(summary, detail),
        samples: buildSamples(summary, detail),
    }
}
