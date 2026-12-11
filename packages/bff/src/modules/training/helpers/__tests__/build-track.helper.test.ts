// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildTrack, parseTrack } from '@roxcoach/bff/modules/training/helpers/build-track.helper'
import type { HrSample, LatLon } from '@roxcoach/bff/modules/training/types/progress'

const STARTED_AT = '2026-12-01T08:00:00.000Z'
const T0 = Date.parse(STARTED_AT)

const s = (
    offsetS: number,
    values: {
        hr?: number | null
        distanceM?: number | null
        speedMps?: number | null
        position?: LatLon | null
    } = {}
): HrSample => ({
    t: T0 + offsetS * 1000,
    hr: values.hr ?? null,
    distanceM: values.distanceM ?? null,
    speedMps: values.speedMps ?? null,
    position: values.position,
})

describe('buildTrack', () => {
    it('buckets samples into 5 s points with the last known values', () => {
        const samples = [
            s(0, { distanceM: 0, hr: 120, speedMps: 2.5, position: { lat: 38.7, lon: -9.1 } }),
            s(2, { distanceM: 5, hr: 124, speedMps: 2.5, position: { lat: 38.70001, lon: -9.1 } }),
            s(4, { distanceM: 10, hr: 126, speedMps: 2.5, position: { lat: 38.70002, lon: -9.1 } }),
            s(6, { distanceM: 15, hr: 130, speedMps: 2.5, position: { lat: 38.70003, lon: -9.1 } }),
        ]
        expect(buildTrack(samples, STARTED_AT)).toEqual({
            v: 1,
            step_s: 5,
            points: [
                [0, 10, 38.70002, -9.1, 123, 2.5],
                [5, 15, 38.70003, -9.1, 130, 2.5],
            ],
        })
    })

    it('rounds lat and lon to 5 decimals, distance to 0.1 and speed to 0.01', () => {
        const track = buildTrack(
            [
                s(0, {
                    distanceM: 12.345,
                    speedMps: 3.14159,
                    position: { lat: 38.7123456, lon: -9.1398765 },
                }),
            ],
            STARTED_AT
        )
        expect(track.points).toEqual([[0, 12.3, 38.71235, -9.13988, null, 3.14]])
    })

    it('leaves no point for a bucket with no sample (a pause)', () => {
        const track = buildTrack([s(0, { distanceM: 0 }), s(60, { distanceM: 10 })], STARTED_AT)
        expect(track.points.map((point) => point[0])).toEqual([0, 60])
    })

    it('keeps null positions', () => {
        const track = buildTrack([s(0, { distanceM: 3 })], STARTED_AT)
        expect(track.points).toEqual([[0, 3, null, null, null, null]])
    })

    it('carries the last distance forward when a sample has none', () => {
        const track = buildTrack([s(0, { distanceM: 40 }), s(5, { hr: 140 })], STARTED_AT)
        expect(track.points).toEqual([
            [0, 40, null, null, null, null],
            [5, 40, null, null, 140, null],
        ])
    })

    it('drops heart rate outside the valid range', () => {
        const track = buildTrack([s(0, { distanceM: 0, hr: 20 })], STARTED_AT)
        expect(track.points[0]![4]).toBeNull()
    })

    it('ignores samples before the start', () => {
        const track = buildTrack([s(-10, { distanceM: 0 }), s(0, { distanceM: 1 })], STARTED_AT)
        expect(track.points).toEqual([[0, 1, null, null, null, null]])
    })

    it('returns empty points for no samples', () => {
        expect(buildTrack([], STARTED_AT)).toEqual({ v: 1, step_s: 5, points: [] })
    })
})

describe('parseTrack', () => {
    it('accepts a valid track', () => {
        const track = { v: 1, step_s: 5, points: [[0, 0, 38.7, -9.1, 120, 2.5]] }
        expect(parseTrack(track)).toEqual(track)
    })

    it('accepts null values inside a point', () => {
        const track = { v: 1, step_s: 5, points: [[0, 0, null, null, null, null]] }
        expect(parseTrack(track)).toEqual(track)
    })

    it('rejects another version', () => {
        expect(parseTrack({ v: 2, step_s: 5, points: [] })).toBeNull()
    })

    it('returns null for null', () => {
        expect(parseTrack(null)).toBeNull()
    })
})
