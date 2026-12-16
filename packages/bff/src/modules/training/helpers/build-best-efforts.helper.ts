import { z } from 'zod'
import {
    BEST_EFFORTS,
    BEST_EFFORT_DISTANCE_IDS,
} from '@roxcoach/bff/core/constants/best-efforts.constants'
import {
    isEnduranceSport,
    type EnduranceSport,
} from '@roxcoach/bff/core/constants/progress.constants'
import type { BestEffort, BestEfforts, Track } from '@roxcoach/bff/modules/training/types/progress'

type Sample = { t: number; d: number }

type Candidate = { time: number; start: number }

const MAX_SIGNAL_GAP_S = 60
const MAX_PAUSE_ADVANCE_M = 50
const DISTANCE_EPSILON_M = 1e-6

const bestEffortsSchema = z.object({
    v: z.number(),
    efforts: z.partialRecord(
        z.enum(BEST_EFFORT_DISTANCE_IDS),
        z.object({ time_s: z.number(), start_s: z.number() })
    ),
})

const isBreak = (a: Sample, b: Sample, maxSpeedMps: number) => {
    const dt = b.t - a.t
    const dd = b.d - a.d
    if (dd < 0) return true
    if (dt > 0 && dd / dt > maxSpeedMps) return true
    return dt > MAX_SIGNAL_GAP_S && dd > MAX_PAUSE_ADVANCE_M
}

const splitStretches = (samples: Sample[], maxSpeedMps: number): Sample[][] => {
    const stretches: Sample[][] = []
    let current: Sample[] = []
    for (const sample of samples) {
        const previous = current.at(-1)
        if (previous && isBreak(previous, sample, maxSpeedMps)) {
            stretches.push(current)
            current = []
        }
        current.push(sample)
    }
    if (current.length > 0) stretches.push(current)
    return stretches
}

const interpolateTime = (from: Sample, to: Sample, distanceM: number) => {
    const span = to.d - from.d
    if (span <= 0) return to.t
    return from.t + ((distanceM - from.d) / span) * (to.t - from.t)
}

const candidatesForDistance = (stretch: Sample[], distanceM: number): Candidate[] => {
    const candidates: Candidate[] = []
    let j = 0
    for (let i = 0; i < stretch.length; i++) {
        const target = stretch[i].d + distanceM
        while (j < stretch.length && stretch[j].d < target - DISTANCE_EPSILON_M) j++
        if (j >= stretch.length) break
        const end =
            stretch[j].d - target <= DISTANCE_EPSILON_M &&
            target - stretch[j].d <= DISTANCE_EPSILON_M
                ? stretch[j].t
                : interpolateTime(stretch[j - 1], stretch[j], target)
        candidates.push({ time: end - stretch[i].t, start: stretch[i].t })
    }
    let i = 0
    for (let k = 0; k < stretch.length; k++) {
        const target = stretch[k].d - distanceM
        if (target < stretch[0].d - DISTANCE_EPSILON_M) continue
        while (i + 1 < k && stretch[i + 1].d <= target + DISTANCE_EPSILON_M) i++
        if (stretch[i].d > target + DISTANCE_EPSILON_M) continue
        const start =
            Math.abs(stretch[i].d - target) <= DISTANCE_EPSILON_M || i + 1 > k
                ? stretch[i].t
                : interpolateTime(stretch[i], stretch[i + 1], target)
        candidates.push({ time: stretch[k].t - start, start })
    }
    return candidates
}

export function buildBestEfforts(track: Track, sport: EnduranceSport): BestEfforts {
    const { version, distances, maxSpeedMps, minPaceSPerKm } = BEST_EFFORTS[sport]
    const efforts: BestEfforts['efforts'] = {}
    const hasPosition = track.points.some(([, , lat, lon]) => lat !== null && lon !== null)
    if (track.points.length < 2 || !hasPosition) {
        return { v: version, efforts }
    }
    const stretches = splitStretches(
        track.points.map(([t, d]) => ({ t, d })),
        maxSpeedMps
    )
    for (const { id, distanceM } of distances) {
        let best: BestEffort | null = null
        for (const stretch of stretches) {
            for (const candidate of candidatesForDistance(stretch, distanceM)) {
                if (candidate.time <= 0) continue
                if ((candidate.time / distanceM) * 1000 < minPaceSPerKm) continue
                const time_s = Math.round(candidate.time)
                const start_s = Math.round(candidate.start)
                if (
                    !best ||
                    time_s < best.time_s ||
                    (time_s === best.time_s && start_s < best.start_s)
                ) {
                    best = { time_s, start_s }
                }
            }
        }
        if (best) efforts[id] = best
    }
    return { v: version, efforts }
}

export function bestEffortsForCategory(category: string, track: Track | null): BestEfforts | null {
    if (!isEnduranceSport(category) || track === null) return null
    return buildBestEfforts(track, category)
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parsed by the zod schema right below
export function parseBestEfforts(value: unknown): BestEfforts | null {
    const parsed = bestEffortsSchema.safeParse(value)
    return parsed.success ? parsed.data : null
}
