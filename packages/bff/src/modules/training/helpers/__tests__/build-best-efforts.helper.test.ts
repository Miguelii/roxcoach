// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
    bestEffortsForCategory,
    buildBestEfforts,
    parseBestEfforts,
} from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import type { Track, TrackPoint } from '@roxcoach/bff/modules/training/types/progress'

type Leg = { distanceM: number; speedMps: number }

const point = (offsetS: number, distanceM: number, gps = true): TrackPoint => [
    offsetS,
    distanceM,
    gps ? 38 + distanceM * 1e-6 : null,
    gps ? -9 : null,
    null,
    null,
]

const track = (points: TrackPoint[]): Track => ({ v: 1, step_s: 5, points })

const legs = (parts: Leg[]): Track => {
    const points: TrackPoint[] = [point(0, 0)]
    let t = 0
    let d = 0
    for (const { distanceM, speedMps } of parts) {
        const endT = t + distanceM / speedMps
        const endD = d + distanceM
        for (let next = Math.floor(t / 5) * 5 + 5; next < endT; next += 5) {
            points.push(point(next, d + (next - t) * speedMps))
        }
        points.push(point(endT, endD))
        t = endT
        d = endD
    }
    return track(points)
}

const gridTrack = (distanceAt: (t: number) => number, endT: number): Track =>
    track(Array.from({ length: endT / 5 + 1 }, (_, k) => point(k * 5, distanceAt(k * 5))))

const steady = (distanceM: number, speedMps: number) => legs([{ distanceM, speedMps }])

describe('buildBestEfforts', () => {
    it('measures exact catalog distances on a steady run', () => {
        expect(buildBestEfforts(steady(5000, 4)).efforts).toEqual({
            '5k': { time_s: 1250, start_s: 0 },
        })
        expect(buildBestEfforts(steady(10000, 4)).efforts['10k']?.time_s).toBe(2500)
        expect(buildBestEfforts(steady(21097.5, 4)).efforts.half?.time_s).toBe(5274)
        expect(buildBestEfforts(steady(42195, 4)).efforts.marathon?.time_s).toBe(10549)
    })

    it('never extends a run beyond its last point', () => {
        expect(buildBestEfforts(steady(21000, 4)).efforts.half).toBeUndefined()
        expect(buildBestEfforts(steady(42000, 4)).efforts.marathon).toBeUndefined()
    })

    it('finds the fastest segment inside a longer run', () => {
        const effort = buildBestEfforts(
            legs([
                { distanceM: 2000, speedMps: 3 },
                { distanceM: 5000, speedMps: 5 },
                { distanceM: 2000, speedMps: 3 },
            ])
        ).efforts['5k']
        expect(Math.abs((effort?.time_s ?? 0) - 1000)).toBeLessThanOrEqual(1)
        expect(Math.abs((effort?.start_s ?? 0) - 667)).toBeLessThanOrEqual(5)
    })

    it('matches the exact time when the fast part starts on a point', () => {
        const effort = buildBestEfforts(
            legs([
                { distanceM: 300, speedMps: 3 },
                { distanceM: 5000, speedMps: 4.8 },
                { distanceM: 300, speedMps: 3 },
            ])
        ).efforts['5k']
        expect(Math.abs((effort?.time_s ?? 0) - 5000 / 4.8)).toBeLessThanOrEqual(1)
    })

    it('matches the exact time when the fast part ends on a point', () => {
        const fastSpeedMps = 5000 / (1100 - 310 / 3)
        const effort = buildBestEfforts(
            legs([
                { distanceM: 310, speedMps: 3 },
                { distanceM: 5000, speedMps: fastSpeedMps },
                { distanceM: 300, speedMps: 3 },
            ])
        ).efforts['5k']
        expect(Math.abs((effort?.time_s ?? 0) - 5000 / fastSpeedMps)).toBeLessThanOrEqual(1)
    })

    it('interpolates an end between points when the fast part starts on a point', () => {
        const fastEndT = 100 + 5000 / 4.8
        const distanceAt = (t: number) =>
            t <= 100 ? 3 * t : t <= fastEndT ? 300 + 4.8 * (t - 100) : 5300 + 3 * (t - fastEndT)
        const effort = buildBestEfforts(gridTrack(distanceAt, 1200)).efforts['5k']
        expect(Math.abs((effort?.time_s ?? 0) - 5000 / 4.8)).toBeLessThanOrEqual(1)
    })

    it('interpolates a start between points when the fast part ends on a point', () => {
        const fastStartT = 1100 - 5000 / 4.8
        const distanceAt = (t: number) =>
            t <= fastStartT ? 3 * t : 3 * fastStartT + 4.8 * (t - fastStartT)
        const effort = buildBestEfforts(gridTrack(distanceAt, 1100)).efforts['5k']
        expect(Math.abs((effort?.time_s ?? 0) - 5000 / 4.8)).toBeLessThanOrEqual(1)
    })

    it('counts a pause with no advance as time', () => {
        const first = legs([{ distanceM: 2500, speedMps: 4 }]).points
        const [lastT, lastD] = first.at(-1) ?? point(0, 0)
        const pauseEnd = lastT + 120
        const second = legs([{ distanceM: 2500, speedMps: 4 }]).points.map(
            ([t, d, ...other]): TrackPoint => [pauseEnd + t, lastD + d, ...other]
        )
        const effort = buildBestEfforts(track([...first, ...second.slice(1)])).efforts['5k']
        expect(effort?.time_s).toBe(1370)
    })

    it('does not cross a lost signal that advances more than 50 m', () => {
        const first = legs([{ distanceM: 2500, speedMps: 4 }]).points
        const [lastT, lastD] = first.at(-1) ?? point(0, 0)
        const second = legs([{ distanceM: 2500, speedMps: 4 }]).points.map(
            ([t, d, ...other]): TrackPoint => [lastT + 120 + t, lastD + 300 + d, ...other]
        )
        expect(buildBestEfforts(track([...first, ...second])).efforts['5k']).toBeUndefined()
    })

    it('does not cross a distance that goes down', () => {
        const run = legs([{ distanceM: 3000, speedMps: 4 }])
        const resumed = legs([{ distanceM: 3000, speedMps: 4 }]).points.map(
            ([t, ...rest]): TrackPoint => [t + 755, ...rest]
        )
        expect(buildBestEfforts(track([...run.points, ...resumed])).efforts['5k']).toBeUndefined()
    })

    it('does not cross an impossible speed step', () => {
        const run = legs([{ distanceM: 3000, speedMps: 4 }]).points
        const [lastT, lastD] = run[run.length - 1]
        const rest = legs([{ distanceM: 3000, speedMps: 4 }]).points.map(
            ([t, d, ...other]): TrackPoint => [lastT + 5 + t, lastD + 60 + d, ...other]
        )
        expect(buildBestEfforts(track([...run, ...rest])).efforts['5k']).toBeUndefined()
    })

    it('discards segments faster than 150 s/km', () => {
        expect(buildBestEfforts(steady(5000, 7)).efforts['5k']).toBeUndefined()
    })

    it('has no efforts without positions or enough points', () => {
        const noGps = track(steady(5000, 4).points.map(([t, d]) => point(t, d, false)))
        expect(buildBestEfforts(noGps)).toEqual({ v: 1, efforts: {} })
        expect(buildBestEfforts(track([]))).toEqual({ v: 1, efforts: {} })
        expect(buildBestEfforts(track([point(0, 0)]))).toEqual({ v: 1, efforts: {} })
    })
})

describe('bestEffortsForCategory', () => {
    it('only computes runs with a track', () => {
        expect(bestEffortsForCategory('ride', steady(5000, 4))).toBeNull()
        expect(bestEffortsForCategory('run', null)).toBeNull()
        expect(bestEffortsForCategory('run', steady(5000, 4))?.efforts['5k']?.time_s).toBe(1250)
    })
})

describe('parseBestEfforts', () => {
    it('accepts its own output', () => {
        const value = buildBestEfforts(steady(5000, 4))
        expect(parseBestEfforts(value)).toEqual(value)
    })

    it('rejects invalid values', () => {
        expect(parseBestEfforts(null)).toBeNull()
        expect(parseBestEfforts({ efforts: {} })).toBeNull()
        expect(
            parseBestEfforts({ v: 1, efforts: { '5k': { time_s: '1250', start_s: 0 } } })
        ).toBeNull()
    })
})
