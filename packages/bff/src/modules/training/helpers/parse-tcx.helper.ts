import { Effect } from 'effect'
import { z } from 'zod'
import { ActivityFileParseError } from '@roxcoach/bff/lib/errors'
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
import { buildTrack, toPosition } from '@roxcoach/bff/modules/training/helpers/build-track.helper'
import type {
    ActivityCategory,
    ParsedActivity,
    ParsedLap,
} from '@roxcoach/bff/modules/training/types'
import type { HrSample } from '@roxcoach/bff/modules/training/types/progress'

type Maybe<T> = T | undefined
type LapWithMax = { lap: ParsedLap; maxHr: number | null }

// parseTagValue is off, so every leaf is a string.
const TCX_CATEGORIES = new Map<string, ActivityCategory>([
    ['Running', 'run'],
    ['Biking', 'ride'],
])

const leaf = z.string().optional()
// oxlint-disable-next-line unicorn/no-useless-undefined -- zod needs the fallback value spelled out
const hrSchema = z.object({ Value: leaf }).optional().catch(undefined)
const positionSchema = z
    .object({ LatitudeDegrees: leaf, LongitudeDegrees: leaf })
    .optional()
    // oxlint-disable-next-line unicorn/no-useless-undefined -- zod needs the fallback value spelled out
    .catch(undefined)
const trackpointSchema = z.object({
    Time: leaf,
    HeartRateBpm: hrSchema,
    DistanceMeters: leaf,
    Position: positionSchema,
})
const lapSchema = z.object({
    '@_StartTime': leaf,
    TotalTimeSeconds: leaf,
    DistanceMeters: leaf,
    Calories: leaf,
    Track: z.array(z.object({ Trackpoint: z.array(trackpointSchema).default([]) })).catch([]),
    AverageHeartRateBpm: hrSchema,
    MaximumHeartRateBpm: hrSchema,
})
const tcxSchema = z.object({
    TrainingCenterDatabase: z.object({
        Activities: z.object({
            Activity: z.array(
                z.object({
                    '@_Sport': leaf,
                    Notes: leaf,
                    Lap: z.array(lapSchema).default([]),
                })
            ),
        }),
    }),
})
type TcxLap = z.infer<typeof lapSchema>

const textOf = (v: Maybe<string>): string | null => (v && v.trim() !== '' ? v.trim() : null)
const sum = (values: (number | null)[]): number | null => {
    const present = values.filter((v): v is number => v !== null)
    return present.length > 0 ? present.reduce((a, b) => a + b, 0) : null
}
const hrValue = (v: Maybe<{ Value?: Maybe<string> }>): number | null => numOf(v?.Value)

// Maps trackpoints to HR samples. TCX has no speed leaf, so distance comes from DistanceMeters.
export function tcxSamples(laps: TcxLap[]): HrSample[] {
    return laps
        .flatMap((l) => l.Track.flatMap((t) => t.Trackpoint))
        .flatMap((p) => {
            const iso = isoOf(p.Time)
            if (iso === null) return []
            return [
                {
                    t: Date.parse(iso),
                    hr: hrValue(p.HeartRateBpm),
                    distanceM: numOf(p.DistanceMeters),
                    speedMps: null,
                    position: toPosition(
                        numOf(p.Position?.LatitudeDegrees),
                        numOf(p.Position?.LongitudeDegrees)
                    ),
                },
            ]
        })
}

// The lap start falls back to the first trackpoint time when StartTime is missing.
function parseLap(lap: TcxLap, index: number): LapWithMax | null {
    const firstPoint = lap.Track.flatMap((t) => t.Trackpoint.flatMap((p) => isoOf(p.Time) ?? []))[0]
    const startedAt = isoOf(lap['@_StartTime']) ?? firstPoint
    if (!startedAt) return null
    const elapsed = numOf(lap.TotalTimeSeconds)
    const distance = numOf(lap.DistanceMeters)
    const avg = hrValue(lap.AverageHeartRateBpm)
    const max = hrValue(lap.MaximumHeartRateBpm)
    const calories = numOf(lap.Calories)
    return {
        maxHr: max,
        lap: {
            lapIndex: index,
            name: null,
            startedAt,
            elapsedTimeS: elapsed === null ? null : Math.round(elapsed),
            movingTimeS: null,
            distanceM: distance,
            avgHr: avg === null ? null : Math.round(avg),
            avgSpeedMps: elapsed && distance !== null ? distance / elapsed : null,
            calories: calories === null ? null : Math.round(calories),
        },
    }
}

// Mean of the lap averages weighted by lap duration (plain mean when a duration is missing).
function weightedAvgHr(laps: ParsedLap[]): number | null {
    const withHr = laps.filter((l) => l.avgHr !== null)
    if (withHr.length === 0) return null
    const weighted = withHr.every((l) => (l.elapsedTimeS ?? 0) > 0)
    const weights = withHr.map((l) => (weighted ? (l.elapsedTimeS ?? 0) : 1))
    const total = weights.reduce((a, b) => a + b, 0)
    const acc = withHr.reduce((a, l, i) => a + (l.avgHr ?? 0) * (weights[i] ?? 0), 0)
    return Math.round(acc / total)
}

function build(root: XmlTree): ParsedActivity | null {
    const node = tcxSchema.parse(root).TrainingCenterDatabase.Activities.Activity[0]
    if (!node) return null
    const parsed = node.Lap.flatMap((l, i) => parseLap(l, i) ?? [])
    const laps = parsed.map((p) => p.lap)
    const first = laps[0]
    if (!first) return null
    const sport = textOf(node['@_Sport'])
    const note = textOf(node.Notes)
    const elapsed = sum(laps.map((l) => l.elapsedTimeS))
    const distance = sum(laps.map((l) => l.distanceM))
    const maxes = parsed.flatMap((p) => p.maxHr ?? [])
    const samples = tcxSamples(node.Lap)
    return {
        format: 'tcx',
        startedAt: first.startedAt,
        sportType: sport,
        category: TCX_CATEGORIES.get(sport ?? '') ?? 'other',
        name: note ?? sport ?? 'Activity',
        distanceM: distance,
        movingTimeS: null,
        elapsedTimeS: elapsed,
        elevationGainM: null,
        avgHr: weightedAvgHr(laps),
        maxHr:
            maxes.length > 0 ? Math.round(maxes.reduce((a, b) => Math.max(a, b), -Infinity)) : null,
        avgSpeedMps: elapsed && distance !== null ? distance / elapsed : null,
        calories: sum(laps.map((l) => l.calories)),
        noteText: note,
        laps,
        hrHistogram: buildHrHistogram(samples),
        paceHistogram: buildPaceHistogram(samples),
        hrSeries: buildHrSeries(samples, first.startedAt),
        track: buildTrack(samples, first.startedAt),
    }
}

export function parseTcx(bytes: Uint8Array) {
    return Effect.try({
        try: () => {
            const activity = build(parseXml(bytes))
            if (!activity) throw new Error('empty tcx')
            return activity
        },
        catch: (cause) =>
            new ActivityFileParseError({
                cause: cause instanceof Error ? cause.name : 'unknown',
                error_hash: ErrorCode.TRAINING_FILE_PARSE,
            }),
    })
}
