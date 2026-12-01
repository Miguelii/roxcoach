import { z } from 'zod'
import { MAX_HR_BPM, MIN_HR_BPM, TRACK_STEP_S } from '@/_bff/core/constants/progress.constants'
import type { HrSample, LatLon, Track, TrackPoint } from '@/_bff/modules/training/types/progress'

type Bucket = {
    distanceM: number
    position: LatLon | null
    speedMps: number | null
    hrSum: number
    hrCount: number
}

const nullableNumber = z.number().nullable()

const trackSchema = z.object({
    v: z.literal(1),
    step_s: z.number(),
    points: z.array(
        z.tuple([
            z.number(),
            z.number(),
            nullableNumber,
            nullableNumber,
            nullableNumber,
            nullableNumber,
        ])
    ),
})

const round = (value: number, decimals: number) => {
    const factor = 10 ** decimals
    return Math.round(value * factor) / factor
}

const finiteOrNull = (value: number | null) =>
    value !== null && Number.isFinite(value) ? value : null

const validHr = (hr: number | null): hr is number =>
    hr !== null && Number.isFinite(hr) && hr >= MIN_HR_BPM && hr <= MAX_HR_BPM

// A GPS fix when both coordinates are finite and inside the valid ranges, else null.
export function toPosition(lat: number | null, lon: number | null): LatLon | null {
    if (lat === null || lon === null || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
    return { lat, lon }
}

// One point per bucket from the start: the bucket's last distance (carried forward from earlier
// buckets when it has none), last position and last speed, and its mean heart rate. A bucket with
// no sample (a pause) has no point.
export function buildTrack(samples: HrSample[], startedAt: string): Track {
    const start = Date.parse(startedAt)
    const buckets = new Map<number, Bucket>()
    let lastDistanceM = 0
    const ordered = samples.toSorted((a, b) => a.t - b.t)
    for (const sample of ordered) {
        const offsetS = (sample.t - start) / 1000
        if (!(offsetS >= 0)) continue
        const distanceM = finiteOrNull(sample.distanceM)
        if (distanceM !== null) lastDistanceM = distanceM
        const index = Math.floor(offsetS / TRACK_STEP_S)
        const bucket = buckets.get(index) ?? {
            distanceM: lastDistanceM,
            position: null,
            speedMps: null,
            hrSum: 0,
            hrCount: 0,
        }
        bucket.distanceM = lastDistanceM
        if (sample.position) bucket.position = sample.position
        const speedMps = finiteOrNull(sample.speedMps)
        if (speedMps !== null) bucket.speedMps = speedMps
        const { hr } = sample
        if (validHr(hr)) {
            bucket.hrSum += hr
            bucket.hrCount += 1
        }
        buckets.set(index, bucket)
    }
    const points = [...buckets.entries()]
        .toSorted(([a], [b]) => a - b)
        .map(([index, bucket]): TrackPoint => [
            index * TRACK_STEP_S,
            round(bucket.distanceM, 1),
            bucket.position === null ? null : round(bucket.position.lat, 5),
            bucket.position === null ? null : round(bucket.position.lon, 5),
            bucket.hrCount === 0 ? null : Math.round(bucket.hrSum / bucket.hrCount),
            bucket.speedMps === null ? null : round(bucket.speedMps, 2),
        ])
    return { v: 1, step_s: TRACK_STEP_S, points }
}

// Validates a stored track (version 1 only); null means "not computed".
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parsed by the zod schema right below
export function parseTrack(value: unknown): Track | null {
    const result = trackSchema.safeParse(value)
    return result.success ? result.data : null
}
