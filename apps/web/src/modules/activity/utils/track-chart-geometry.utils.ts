import { niceTicks, smoothPath } from '@/modules/activity/utils/run-chart.utils'
import type { SeriesConfig } from '@/modules/activity/constants/track-chart.constants'
import type { TrackSeriesPoint } from '@/modules/activity/utils/track.utils'

export type ChartPlot = {
    width: number
    height: number
    pad: { top: number; right: number; bottom: number; left: number }
}

export type Axis = { ticks: number[]; sy: (value: number) => number }

export function buildAxis(
    values: number[],
    config: SeriesConfig,
    { height, pad }: ChartPlot
): Axis {
    const ticks = niceTicks(
        Math.min(...values) - config.step * 0.5,
        Math.max(...values) + config.step * 0.5,
        config.step
    )
    const min = ticks[0]!
    const max = ticks.at(-1)!
    const plotHeight = height - pad.top - pad.bottom
    const sy = (value: number) => {
        const unit = (value - min) / (max - min || 1)
        return pad.top + (config.invert ? unit : 1 - unit) * plotHeight
    }
    return { ticks, sy }
}

// One path per run of points with a value, so a gap (no speed, no heart rate) breaks the line.
export function segmentPaths(
    series: TrackSeriesPoint[],
    key: SeriesConfig['key'],
    sx: (km: number) => number,
    sy: (value: number) => number
): string[] {
    const paths: string[] = []
    let current: { x: number; y: number }[] = []
    for (const point of series) {
        const value = point[key]
        if (value === null) {
            if (current.length > 1) paths.push(smoothPath(current))
            current = []
            continue
        }
        current.push({ x: sx(point.km), y: sy(value) })
    }
    if (current.length > 1) paths.push(smoothPath(current))
    return paths
}
