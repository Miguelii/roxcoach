import { Decoder, Stream } from '@garmin/fitsdk'
import { Effect } from 'effect'
import { ActivityFileParseError } from '@roxcoach/bff/lib/errors'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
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

// The SDK returns decoded values: Date timestamps, seconds, meters, enum names as strings.
type Maybe<T> = T | null | undefined
type FitMessage = {
    timestamp?: Maybe<Date>
    startTime?: Maybe<Date>
    sport?: Maybe<string>
    subSport?: Maybe<string>
    totalElapsedTime?: Maybe<number>
    totalTimerTime?: Maybe<number>
    totalDistance?: Maybe<number>
    totalAscent?: Maybe<number>
    totalCalories?: Maybe<number>
    avgHeartRate?: Maybe<number>
    maxHeartRate?: Maybe<number>
    avgSpeed?: Maybe<number>
    enhancedAvgSpeed?: Maybe<number>
    heartRate?: Maybe<number>
    distance?: Maybe<number>
    speed?: Maybe<number>
    enhancedSpeed?: Maybe<number>
    positionLat?: Maybe<number>
    positionLong?: Maybe<number>
}
type FitMessages = {
    sessionMesgs?: FitMessage[]
    lapMesgs?: FitMessage[]
    recordMesgs?: FitMessage[]
}

const num = (v: Maybe<number>): number | null =>
    v !== null && v !== undefined && Number.isFinite(v) ? v : null
const int = (v: Maybe<number>): number | null => {
    const n = num(v)
    return n === null ? null : Math.round(n)
}
const iso = (v: Maybe<Date>): string | null =>
    v instanceof Date && !Number.isNaN(v.getTime()) ? v.toISOString() : null
const str = (v: Maybe<string>): string | null => (v ? v : null)
// FIT stores coordinates in semicircles (2^31 per 180 degrees); a value already within the degree
// range is kept as is.
const degrees = (v: Maybe<number>): number | null => {
    const n = num(v)
    if (n === null) return null
    return Math.abs(n) > 180 ? (n * 180) / 2 ** 31 : n
}

const INDOOR_CYCLING = new Set(['indoor_cycling', 'spin'])

export function categoryFromSport(
    sport: string | null,
    subSport?: string | null
): ActivityCategory {
    if (sport === 'running') return 'run'
    if (sport === 'cycling') return INDOOR_CYCLING.has(subSport ?? '') ? 'other' : 'ride'
    if (sport === 'cross_training') return 'cross'
    if (sport === 'training' && subSport === 'strength_training') return 'strength'
    return 'other'
}

// Maps FIT records to HR samples: cumulative distance, enhanced speed preferred over speed.
export function fitSamples(records: FitMessage[]): HrSample[] {
    return records.flatMap((r) => {
        const ms = r.timestamp instanceof Date ? r.timestamp.getTime() : Number.NaN
        if (!Number.isFinite(ms)) return []
        return [
            {
                t: ms,
                hr: num(r.heartRate),
                distanceM: num(r.distance),
                speedMps: num(r.enhancedSpeed) ?? num(r.speed),
                position: toPosition(degrees(r.positionLat), degrees(r.positionLong)),
            },
        ]
    })
}

function parseLap(lap: FitMessage, index: number): ParsedLap | null {
    const startedAt = iso(lap.startTime)
    if (!startedAt) return null
    return {
        lapIndex: index,
        name: null,
        startedAt,
        elapsedTimeS: int(lap.totalElapsedTime),
        movingTimeS: int(lap.totalTimerTime),
        distanceM: num(lap.totalDistance),
        avgHr: int(lap.avgHeartRate),
        avgSpeedMps: num(lap.enhancedAvgSpeed) ?? num(lap.avgSpeed),
        calories: int(lap.totalCalories),
    }
}

function fromRecords(records: FitMessage[]) {
    const times = records.flatMap((r) => iso(r.timestamp) ?? [])
    const hrs = records.flatMap((r) => num(r.heartRate) ?? [])
    const first = times[0]
    const last = times.at(-1)
    if (first === undefined || last === undefined) return null
    const elapsed = Math.round((Date.parse(last) - Date.parse(first)) / 1000)
    return {
        startedAt: first,
        elapsedTimeS: elapsed,
        avgHr: hrs.length > 0 ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
        maxHr: hrs.length > 0 ? hrs.reduce((a, b) => Math.max(a, b), -Infinity) : null,
    }
}

function build(messages: FitMessages): ParsedActivity | null {
    const session = messages.sessionMesgs?.[0]
    const records = messages.recordMesgs ?? []
    const laps = (messages.lapMesgs ?? []).flatMap((lap, i) => parseLap(lap, i) ?? [])
    const sport = str(session?.sport)
    const subSport = str(session?.subSport)
    const samples = fitSamples(records)
    const base = {
        format: 'fit' as const,
        sportType: sport,
        category: categoryFromSport(sport, subSport),
        name: sport ?? 'Activity',
        elevationGainM: num(session?.totalAscent),
        noteText: null,
        laps,
        hrHistogram: buildHrHistogram(samples),
        paceHistogram: buildPaceHistogram(samples),
    }
    const sessionStart = iso(session?.startTime)
    if (session && sessionStart) {
        return {
            ...base,
            startedAt: sessionStart,
            distanceM: num(session.totalDistance),
            movingTimeS: int(session.totalTimerTime),
            elapsedTimeS: int(session.totalElapsedTime),
            avgHr: int(session.avgHeartRate),
            maxHr: int(session.maxHeartRate),
            avgSpeedMps: num(session.enhancedAvgSpeed) ?? num(session.avgSpeed),
            calories: int(session.totalCalories),
            hrSeries: buildHrSeries(samples, sessionStart),
            track: buildTrack(samples, sessionStart),
        }
    }
    const derived = fromRecords(records)
    if (!derived) return null
    return {
        ...base,
        startedAt: derived.startedAt,
        distanceM: null,
        movingTimeS: derived.elapsedTimeS,
        elapsedTimeS: derived.elapsedTimeS,
        avgHr: derived.avgHr,
        maxHr: derived.maxHr,
        avgSpeedMps: null,
        calories: null,
        hrSeries: buildHrSeries(samples, derived.startedAt),
        track: buildTrack(samples, derived.startedAt),
    }
}

export function parseFit(bytes: Uint8Array) {
    return Effect.try({
        try: () => {
            const decoder = new Decoder(Stream.fromByteArray(bytes))
            if (!decoder.isFIT() || !decoder.checkIntegrity()) throw new Error('invalid fit')
            const { messages, errors } = decoder.read()
            if (errors.length > 0) throw new Error('fit decode errors')
            // SAFETY: the SDK message shapes are a superset of FitMessages, every field is read null-safely.
            const activity = build(messages as FitMessages)
            if (!activity) throw new Error('empty fit')
            return activity
        },
        catch: (cause) =>
            new ActivityFileParseError({
                cause: cause instanceof Error ? cause.name : 'unknown',
                error_hash: ErrorCode.TRAINING_FILE_PARSE,
            }),
    })
}
