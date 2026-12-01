import {
    MAX_PACE_S_PER_KM,
    MAX_SAMPLE_GAP_S,
    MIN_PACE_S_PER_KM,
} from '@/_bff/core/constants/progress.constants'
import type { LapDTO } from '@/_bff/modules/training/types'
import type { TrackDTO } from '@/_bff/modules/training/types/progress'
import { toRunSplits } from '@/modules/activity/run-chart-utils'

export type TrackSeriesPoint = {
    index: number
    km: number
    offsetS: number
    paceSPerKm: number | null
    hr: number | null
    speedKmh: number | null
}

type SeriesKey = 'paceSPerKm' | 'speedKmh' | 'hr'

export type RouteCoordinate = { index: number; lngLat: [number, number] }

export type LapRange = { lapIndex: number; fromM: number; toM: number }

const PACE_WINDOW_S = 30
// A ride's speed outside this range (m/s) is a GPS spike or a stop, so the line breaks there.
const MIN_RIDE_SPEED_MPS = 1
const MAX_RIDE_SPEED_MPS = 25

// Pace and speed from the mean speed of the points within half the window on each side, so a single
// noisy GPS second does not spike the line. Null without speed at the point or outside the clamps.
export function toTrackSeries(track: TrackDTO): TrackSeriesPoint[] {
    const { points } = track
    const half = PACE_WINDOW_S / 2
    let from = 0
    let to = 0
    let sum = 0
    let count = 0
    return points.map(([offsetS, distanceM, , , hr, speedMps], index) => {
        while (to < points.length && points[to]![0] <= offsetS + half) {
            const speed = points[to]![5]
            if (speed !== null) {
                sum += speed
                count += 1
            }
            to += 1
        }
        while (points[from]![0] < offsetS - half) {
            const speed = points[from]![5]
            if (speed !== null) {
                sum -= speed
                count -= 1
            }
            from += 1
        }
        let paceSPerKm: number | null = null
        let speedKmh: number | null = null
        if (speedMps !== null && count > 0 && sum > 0) {
            const meanMps = sum / count
            const pace = 1000 / meanMps
            if (pace >= MIN_PACE_S_PER_KM && pace <= MAX_PACE_S_PER_KM) paceSPerKm = pace
            if (meanMps >= MIN_RIDE_SPEED_MPS && meanMps <= MAX_RIDE_SPEED_MPS)
                speedKmh = meanMps * 3.6
        }
        return { index, km: distanceM / 1000, offsetS, paceSPerKm, hr, speedKmh }
    })
}

// A series is worth a line with at least two values.
export const hasSeries = (series: TrackSeriesPoint[], key: SeriesKey) =>
    series.filter((point) => point[key] !== null).length >= 2

export const routeCoordinates = (track: TrackDTO): RouteCoordinate[] =>
    track.points.flatMap(([, , lat, lon], index) =>
        lat === null || lon === null ? [] : [{ index, lngLat: [lon, lat] }]
    )

// The track point the replay shows at `progress` (0..1). The replay clock runs over moving time
// only: a gap between two points longer than MAX_SAMPLE_GAP_S is a pause and takes no replay time.
export function replayIndexAt(track: TrackDTO, progress: number): number {
    const { points } = track
    if (points.length === 0) return 0
    const elapsed: number[] = [0]
    for (let index = 1; index < points.length; index += 1) {
        const gap = points[index]![0] - points[index - 1]![0]
        elapsed.push(elapsed[index - 1]! + (gap <= MAX_SAMPLE_GAP_S ? gap : 0))
    }
    const total = elapsed.at(-1)!
    if (total === 0) return 0
    const target = Math.min(Math.max(progress, 0), 1) * total
    const found = elapsed.findIndex((value) => value >= target)
    return found === -1 ? points.length - 1 : found
}

export const lapDistanceRanges = (laps: LapDTO[]): LapRange[] =>
    toRunSplits(laps).map((split) => ({
        lapIndex: split.lapIndex,
        fromM: split.startM,
        toM: split.startM + split.distanceM,
    }))

export const indicesInRange = (track: TrackDTO, fromM: number, toM: number) =>
    track.points.flatMap(([, distanceM], index) =>
        distanceM >= fromM && distanceM <= toM ? [index] : []
    )

export function nearestIndexAtKm(series: TrackSeriesPoint[], km: number): number {
    let best = 0
    for (const point of series) {
        if (Math.abs(point.km - km) < Math.abs(series[best]!.km - km)) best = point.index
    }
    return best
}
