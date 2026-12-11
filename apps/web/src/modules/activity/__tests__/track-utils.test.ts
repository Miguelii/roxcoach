import { describe, expect, it } from 'vitest'
import type { LapDTO } from '@roxcoach/bff/modules/training/types'
import type { TrackDTO, TrackPoint } from '@roxcoach/bff/modules/training/types/progress'
import {
    hasSeries,
    indicesInRange,
    lapDistanceRanges,
    nearestIndexAtKm,
    replayIndexAt,
    routeCoordinates,
    toTrackSeries,
} from '@/modules/activity/track-utils'

const track = (points: TrackPoint[]): TrackDTO => ({ stepS: 5, points })

const lap = (lapIndex: number, distanceM: number): LapDTO => ({
    lapIndex,
    name: null,
    distanceM,
    elapsedTimeS: distanceM / 3,
    movingTimeS: distanceM / 3,
    avgHr: 150,
    avgSpeedMps: 3,
    station: null,
})

describe('toTrackSeries', () => {
    it('smooths pace over 30 s', () => {
        const points = Array.from({ length: 20 }, (_, index): TrackPoint => [
            index * 5,
            index * 15,
            null,
            null,
            150,
            index % 2 ? 3.5 : 2.5,
        ])
        const series = toTrackSeries(track(points))

        expect(series[10]?.paceSPerKm).toBeGreaterThan(325)
        expect(series[10]?.paceSPerKm).toBeLessThan(342)
        expect(series[10]).toMatchObject({ index: 10, km: 0.15, offsetS: 50, hr: 150 })
    })

    it('leaves pace null outside 150..600 s/km and without speed', () => {
        const series = toTrackSeries(
            track([
                [0, 0, null, null, null, 1],
                [60, 10, null, null, null, null],
            ])
        )

        expect(series[0]?.paceSPerKm).toBeNull()
        expect(series[1]?.paceSPerKm).toBeNull()
    })

    it('gives the smoothed speed in km/h for a ride', () => {
        const series = toTrackSeries(track([[0, 0, null, null, 120, 8]]))

        expect(series[0]?.speedKmh).toBeCloseTo(28.8, 5)
    })

    it('leaves speed null outside 1..25 m/s and without speed', () => {
        const series = toTrackSeries(
            track([
                [0, 0, null, null, null, 30],
                [60, 10, null, null, null, 0.5],
                [120, 20, null, null, null, null],
            ])
        )

        expect(series.map((point) => point.speedKmh)).toEqual([null, null, null])
    })
})

describe('hasSeries', () => {
    it('is false for a run without heart rate', () => {
        const series = toTrackSeries(
            track([
                [0, 0, null, null, null, 3],
                [5, 15, null, null, null, 3],
            ])
        )

        expect(hasSeries(series, 'hr')).toBe(false)
        expect(hasSeries(series, 'paceSPerKm')).toBe(true)
    })
})

describe('routeCoordinates', () => {
    it('drops null positions and swaps to lon, lat', () => {
        expect(
            routeCoordinates(
                track([
                    [0, 0, 38.71, -9.13, null, null],
                    [5, 10, null, null, null, null],
                    [10, 20, 38.72, -9.14, null, null],
                ])
            )
        ).toEqual([
            { index: 0, lngLat: [-9.13, 38.71] },
            { index: 2, lngLat: [-9.14, 38.72] },
        ])
    })
})

describe('replayIndexAt', () => {
    const paused = track([
        [0, 0, null, null, null, 3],
        [5, 15, null, null, null, 3],
        [10, 30, null, null, null, 3],
        [610, 30, null, null, null, 3],
        [615, 45, null, null, null, 3],
        [620, 60, null, null, null, 3],
    ])

    it('skips pauses', () => {
        expect(replayIndexAt(paused, 0.5)).toBe(2)
        expect(replayIndexAt(paused, 0.75)).toBe(4)
    })

    it('starts at the first point and ends at the last', () => {
        expect(replayIndexAt(paused, 0)).toBe(0)
        expect(replayIndexAt(paused, 1)).toBe(5)
    })

    it('clamps progress outside 0..1', () => {
        expect(replayIndexAt(paused, -1)).toBe(0)
        expect(replayIndexAt(paused, 2)).toBe(5)
    })
})

describe('lapDistanceRanges', () => {
    it('gives the cumulative range of each split', () => {
        expect(lapDistanceRanges([lap(1, 1000), lap(2, 1000), lap(3, 500)])).toEqual([
            { lapIndex: 1, fromM: 0, toM: 1000 },
            { lapIndex: 2, fromM: 1000, toM: 2000 },
            { lapIndex: 3, fromM: 2000, toM: 2500 },
        ])
    })
})

describe('indicesInRange', () => {
    it('returns the points whose distance is within the range', () => {
        const points = track([
            [0, 0, null, null, null, null],
            [5, 900, null, null, null, null],
            [10, 1000, null, null, null, null],
            [15, 1500, null, null, null, null],
            [20, 2100, null, null, null, null],
        ])

        expect(indicesInRange(points, 1000, 2000)).toEqual([2, 3])
    })
})

describe('nearestIndexAtKm', () => {
    it('picks the closest point', () => {
        const series = toTrackSeries(
            track([
                [0, 0, null, null, null, null],
                [5, 1000, null, null, null, null],
                [10, 2000, null, null, null, null],
            ])
        )

        expect(nearestIndexAtKm(series, 1.4)).toBe(1)
        expect(nearestIndexAtKm(series, 1.6)).toBe(2)
        expect(nearestIndexAtKm(series, -3)).toBe(0)
    })
})
