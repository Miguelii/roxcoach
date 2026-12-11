import { z } from 'zod'
import {
    HR_SERIES_STEP_S,
    MAX_HR_BPM,
    MIN_HR_BPM,
} from '@roxcoach/bff/core/constants/progress.constants'
import type {
    HrSample,
    HrSeries,
    HrSeriesPoint,
} from '@roxcoach/bff/modules/training/types/progress'

const hrSeriesSchema = z.object({
    v: z.literal(1),
    step_s: z.number(),
    points: z.array(z.tuple([z.number(), z.number()])),
})

// Mean heart rate per bucket from the start, stationary time included (unlike the histogram).
export function buildHrSeries(samples: HrSample[], startedAt: string): HrSeries {
    const start = Date.parse(startedAt)
    const buckets = new Map<number, { sum: number; count: number }>()
    for (const sample of samples) {
        const { hr } = sample
        if (hr === null || !Number.isFinite(hr) || hr < MIN_HR_BPM || hr > MAX_HR_BPM) continue
        const offsetS = (sample.t - start) / 1000
        if (!(offsetS >= 0)) continue
        const index = Math.floor(offsetS / HR_SERIES_STEP_S)
        const bucket = buckets.get(index) ?? { sum: 0, count: 0 }
        bucket.sum += hr
        bucket.count += 1
        buckets.set(index, bucket)
    }
    const points = [...buckets.entries()]
        .toSorted(([a], [b]) => a - b)
        .map(([index, bucket]): HrSeriesPoint => [
            index * HR_SERIES_STEP_S,
            Math.round(bucket.sum / bucket.count),
        ])
    return { v: 1, step_s: HR_SERIES_STEP_S, points }
}

// Validates a stored series (version 1 only); null means "not computed".
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- parsed by the zod schema right below
export function parseHrSeries(value: unknown): HrSeries | null {
    const result = hrSeriesSchema.safeParse(value)
    return result.success ? result.data : null
}
