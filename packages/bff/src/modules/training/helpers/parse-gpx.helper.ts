import { Effect } from 'effect'
import { z } from 'zod'
import { ActivityFileMissingTimeError, ActivityFileParseError } from '@roxcoach/bff/lib/errors'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    isoOf,
    numOf,
    parseXml,
    type XmlTree,
} from '@roxcoach/bff/modules/training/helpers/xml.helper'
import { buildHrHistogram } from '@roxcoach/bff/modules/training/helpers/build-hr-histogram.helper'
import { buildHrSeries } from '@roxcoach/bff/modules/training/helpers/build-hr-series.helper'
import { buildPaceHistogram } from '@roxcoach/bff/modules/training/helpers/build-pace-histogram.helper'
import { RIDE_SPORT_NAMES } from '@roxcoach/bff/core/constants/progress.constants'
import { buildTrack } from '@roxcoach/bff/modules/training/helpers/build-track.helper'
import type { ActivityCategory, ParsedActivity } from '@roxcoach/bff/modules/training/types'
import type { HrSample } from '@roxcoach/bff/modules/training/types/progress'

type Point = {
    lat: number | null
    lon: number | null
    ele: number | null
    time: string | null
    hr: number | null
}

const leaf = z.string().optional()
const pointSchema = z.object({
    '@_lat': leaf,
    '@_lon': leaf,
    ele: leaf,
    time: leaf,
    extensions: z
        .object({ TrackPointExtension: z.object({ hr: leaf }).optional() })
        .optional()
        // oxlint-disable-next-line unicorn/no-useless-undefined -- zod needs the fallback value spelled out
        .catch(undefined),
})
// An empty element arrives as '' and is read as an empty container.
const segSchema = z
    .union([z.object({ trkpt: z.array(pointSchema).default([]) }), z.literal('')])
    .transform((v) => (v === '' ? { trkpt: [] } : v))
const trkSchema = z
    .union([
        z.object({ name: leaf, type: leaf, trkseg: z.array(segSchema).default([]) }),
        z.literal(''),
    ])
    .transform((v) => (v === '' ? { name: undefined, type: undefined, trkseg: [] } : v))
const gpxSchema = z.object({ gpx: z.object({ trk: z.array(trkSchema).default([]) }) })
type GpxPoint = z.infer<typeof pointSchema>

const EARTH_RADIUS_M = 6371000
const RUN_TYPES = new Set(['running', 'run'])
const RIDE_TYPES = new Set<string>(RIDE_SPORT_NAMES)
const rad = (d: number) => (d * Math.PI) / 180

// GPX writers name the sport freely in `<type>`, so the match ignores case.
function gpxCategory(type: string): ActivityCategory {
    const name = type.toLowerCase()
    if (RUN_TYPES.has(name)) return 'run'
    return RIDE_TYPES.has(name) ? 'ride' : 'other'
}

function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
    const dLat = rad(b.lat - a.lat)
    const dLon = rad(b.lon - a.lon)
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
    return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

function readPoint(p: GpxPoint): Point {
    return {
        lat: numOf(p['@_lat']),
        lon: numOf(p['@_lon']),
        ele: numOf(p.ele),
        time: isoOf(p.time),
        hr: numOf(p.extensions?.TrackPointExtension?.hr),
    }
}

// Maps segments to HR samples. Distance is cumulative per segment (restarting at 0, so the gap
// between segments is never bridged) and only counts when both points have lat and lon.
export function gpxSamples(segments: Point[][]): HrSample[] {
    return segments.flatMap((segment) => {
        let cumulative = 0
        let prev: { lat: number; lon: number } | null = null
        return segment.flatMap((p) => {
            const here = p.lat !== null && p.lon !== null ? { lat: p.lat, lon: p.lon } : null
            let distanceM: number | null = null
            if (here !== null && prev !== null) {
                cumulative += haversine(prev, here)
                distanceM = cumulative
            } else if (here !== null) {
                distanceM = cumulative
            }
            prev = here
            const ms = p.time === null ? Number.NaN : Date.parse(p.time)
            if (!Number.isFinite(ms)) return []
            return [{ t: ms, hr: p.hr, distanceM, speedMps: null, position: here }]
        })
    })
}

const sumOf = (values: number[]) => values.reduce((a, b) => a + b, 0)

// Distance and elevation gain are summed per segment: the gap between segments is never bridged.
function segmentStats(segment: Point[]) {
    const positions = segment.flatMap((p) =>
        p.lat !== null && p.lon !== null ? [{ lat: p.lat, lon: p.lon }] : []
    )
    const eles = segment.flatMap((p) => p.ele ?? [])
    return {
        positions: positions.length,
        distance: sumOf(positions.slice(1).map((p, i) => haversine(positions[i]!, p))),
        eles: eles.length,
        gain: sumOf(eles.slice(1).map((e, i) => Math.max(0, e - eles[i]!))),
    }
}

function build(root: XmlTree): ParsedActivity | 'missing-time' | null {
    const trks = gpxSchema.parse(root).gpx.trk
    const segments = trks.flatMap((t) => t.trkseg.map((s) => s.trkpt.map(readPoint)))
    const points = segments.flat()
    const times = points.flatMap((p) => p.time ?? []).map((t) => Date.parse(t))
    if (points.length === 0) return null
    if (times.length === 0) return 'missing-time'
    const min = times.reduce((a, b) => Math.min(a, b), Infinity)
    const max = times.reduce((a, b) => Math.max(a, b), -Infinity)
    const first = new Date(min).toISOString()
    const elapsed = Math.round((max - min) / 1000)

    const stats = segments.map((segment) => segmentStats(segment))
    const distance = stats.some((s) => s.positions > 1) ? sumOf(stats.map((s) => s.distance)) : null
    const gain = stats.some((s) => s.eles > 0) ? sumOf(stats.map((s) => s.gain)) : null
    const hrs = points.flatMap((p) => p.hr ?? [])
    const samples = gpxSamples(segments)

    const trk = trks[0]
    const type = trk?.type?.trim() ?? ''
    const name = trk?.name?.trim() || 'Activity'
    return {
        format: 'gpx',
        startedAt: first,
        sportType: type || null,
        category: gpxCategory(type),
        name,
        distanceM: distance,
        // GPX has no moving time: it equals the elapsed time.
        movingTimeS: elapsed,
        elapsedTimeS: elapsed,
        elevationGainM: gain,
        avgHr: hrs.length > 0 ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
        maxHr: hrs.length > 0 ? Math.round(hrs.reduce((a, b) => Math.max(a, b), -Infinity)) : null,
        avgSpeedMps: distance !== null && elapsed > 0 ? distance / elapsed : null,
        calories: null,
        noteText: null,
        laps: [],
        hrHistogram: buildHrHistogram(samples),
        paceHistogram: buildPaceHistogram(samples),
        hrSeries: buildHrSeries(samples, first),
        track: buildTrack(samples, first),
    }
}

const invalidGpx = (cause: unknown) =>
    new ActivityFileParseError({
        cause: cause instanceof Error ? cause.name : 'unknown',
        error_hash: ErrorCode.TRAINING_FILE_PARSE,
    })

export function parseGpx(bytes: Uint8Array) {
    return Effect.gen(function* () {
        const activity = yield* Effect.try({
            try: () => {
                const parsed = build(parseXml(bytes))
                if (!parsed) throw new Error('empty gpx')
                return parsed
            },
            catch: invalidGpx,
        })
        if (activity === 'missing-time')
            return yield* new ActivityFileMissingTimeError({
                cause: 'no track point has a time',
                error_hash: ErrorCode.TRAINING_FILE_MISSING_TIME,
            })
        return activity
    })
}
