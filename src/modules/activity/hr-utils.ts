import {
    HR_ZONES,
    zoneOfHeartRate,
    type HrZoneBounds,
    type ZoneNumber,
} from '@/_bff/core/constants/hr-zones.constants'
import { MAX_SAMPLE_GAP_S } from '@/_bff/core/constants/progress.constants'
import type { HrSeriesDTO, HrSeriesPoint } from '@/_bff/modules/training/types/progress'

export type ZoneTime = { zone: ZoneNumber; timeS: number; share: number }

// Each point stands for the time until the next one, so a watch that records every 8 s is not
// undercounted. Across a pause (a gap over the sample limit) and for the last point it counts one step.
export function timeInZones(series: HrSeriesDTO, bounds: HrZoneBounds[]): ZoneTime[] {
    const seconds = new Map<ZoneNumber, number>()
    let totalS = 0
    series.points.forEach(([offsetS, bpm], index) => {
        const next = series.points[index + 1]
        const gapS = next === undefined ? series.stepS : next[0] - offsetS
        const creditS = gapS <= MAX_SAMPLE_GAP_S ? gapS : series.stepS
        const zone = zoneOfHeartRate(bpm, bounds)
        seconds.set(zone, (seconds.get(zone) ?? 0) + creditS)
        totalS += creditS
    })
    return HR_ZONES.map(({ zone }) => {
        const timeS = seconds.get(zone) ?? 0
        return { zone, timeS, share: totalS > 0 ? timeS / totalS : 0 }
    })
}

export function splitAtGaps(points: HrSeriesPoint[], maxGapS: number): HrSeriesPoint[][] {
    const pieces: HrSeriesPoint[][] = []
    let previous: HrSeriesPoint | undefined
    for (const point of points) {
        const current = pieces.at(-1)
        if (current === undefined || previous === undefined || point[0] - previous[0] > maxGapS)
            pieces.push([point])
        else current.push(point)
        previous = point
    }
    return pieces
}

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`

function durationWords(seconds: number): string {
    const minutes = Math.round(seconds / 60)
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    if (hours === 0) return plural(minutes, 'minute')
    return rest === 0 ? plural(hours, 'hour') : `${plural(hours, 'hour')} ${plural(rest, 'minute')}`
}

export const hrChartLabel = (durationS: number, avgBpm: number, peakBpm: number) =>
    `Heart rate over ${durationWords(durationS)}, average ${Math.round(avgBpm)} bpm, peak ${Math.round(peakBpm)} bpm`
