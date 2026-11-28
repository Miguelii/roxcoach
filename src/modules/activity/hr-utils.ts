import {
    HR_ZONES,
    zoneOfHeartRate,
    type HrZoneBounds,
    type ZoneNumber,
} from '@/_bff/core/constants/hr-zones.constants'
import type { HrSeriesDTO, HrSeriesPoint } from '@/_bff/modules/training/types/progress'

export type ZoneTime = { zone: ZoneNumber; timeS: number; share: number }

// Each point stands for one step of the series, in the zone of its heart rate.
export function timeInZones(series: HrSeriesDTO, bounds: HrZoneBounds[]): ZoneTime[] {
    const seconds = new Map<ZoneNumber, number>()
    for (const [, bpm] of series.points) {
        const zone = zoneOfHeartRate(bpm, bounds)
        seconds.set(zone, (seconds.get(zone) ?? 0) + series.stepS)
    }
    const totalS = series.points.length * series.stepS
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
