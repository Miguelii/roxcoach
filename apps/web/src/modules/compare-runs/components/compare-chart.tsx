'use client'

import type { KeyboardEvent, PointerEvent } from 'react'
import { kmTicks } from '@/modules/activity/utils/run-chart.utils'
import {
    buildAxis,
    segmentPaths,
    type ChartPlot,
} from '@/modules/activity/utils/track-chart-geometry.utils'
import {
    SERIES_CONFIG,
    type SeriesConfig,
} from '@/modules/activity/constants/track-chart.constants'
import { nearestIndexAtKm, type TrackSeriesPoint } from '@/modules/activity/utils/track.utils'
import { RUN_LINES } from '@/modules/compare-runs/constants/compare-runs.constants'
import type { RunLabels } from '@/modules/compare-runs/utils/run-labels.utils'
import { RunMarker } from '@/modules/compare-runs/components/run-marker'
import { useElementWidth } from '@/modules/compare-runs/hooks/use-element-width'

type Props = {
    id: 'pace' | 'hr'
    first: TrackSeriesPoint[]
    second: TrackSeriesPoint[]
    dates: RunLabels
    summary: string
    cursorKm: number | null
    onCursorChange: (km: number | null) => void
}

const RUNS = ['first', 'second'] as const
const UNMEASURED_WIDTH = 640
const HEIGHT = 220
const PAD = { top: 12, right: 14, bottom: 28, left: 44 }
const BASELINE = HEIGHT - PAD.bottom
const CURSOR_STEP_KM = 0.1
const MAX_POINT_GAP_KM = 0.1
const MAX_AXIS_STEPS = 7
const KEY_DIRECTIONS = new Map([
    ['ArrowRight', 1],
    ['ArrowLeft', -1],
])

const endKmOf = (series: TrackSeriesPoint[]) => series.at(-1)?.km ?? 0

const roundedKm = (km: number) => Math.round(km * 10) / 10

const valueAtKm = (series: TrackSeriesPoint[], key: SeriesConfig['key'], km: number) => {
    if (roundedKm(km) > roundedKm(endKmOf(series))) return null
    const nearest = series[nearestIndexAtKm(series, km)]
    if (nearest === undefined || Math.abs(nearest.km - km) > MAX_POINT_GAP_KM) return null
    return nearest[key]
}

const withReadableStep = (config: SeriesConfig, values: number[]): SeriesConfig => {
    const range = Math.max(...values) - Math.min(...values)
    let step = config.step
    while (range / step > MAX_AXIS_STEPS) step *= 2
    return { ...config, step }
}

export function CompareChart({
    id,
    first,
    second,
    dates,
    summary,
    cursorKm,
    onCursorChange,
}: Props) {
    const { ref, width } = useElementWidth(UNMEASURED_WIDTH)
    const seriesOf = { first, second }
    const plot: ChartPlot = { width, height: HEIGHT, pad: PAD }
    const plotWidth = width - PAD.left - PAD.right
    const totalKm = Math.max(endKmOf(first), endKmOf(second), 0.01)
    const sx = (km: number) => PAD.left + (km / totalKm) * plotWidth

    const { key } = SERIES_CONFIG[id]
    const values = [...first, ...second].flatMap((point) => point[key] ?? [])
    const config = withReadableStep(SERIES_CONFIG[id], values)
    const axis = buildAxis(values, config, plot)
    const distanceTicks = kmTicks(totalKm)

    const pointAt = (event: PointerEvent<SVGSVGElement>) => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.width === 0) return
        const x = ((event.clientX - rect.left) / rect.width) * width
        const km = ((x - PAD.left) / plotWidth) * totalKm
        onCursorChange(Math.min(Math.max(km, 0), totalKm))
    }

    const moveWithKeys = (event: KeyboardEvent<SVGSVGElement>) => {
        const direction = KEY_DIRECTIONS.get(event.key)
        if (direction === undefined) return
        event.preventDefault()
        if (cursorKm === null && direction < 0) {
            onCursorChange(totalKm)
            return
        }
        const next = roundedKm((cursorKm ?? 0) + direction * CURSOR_STEP_KM)
        onCursorChange(Math.min(Math.max(next, 0), totalKm))
    }

    const cursorX = cursorKm === null ? 0 : sx(cursorKm)
    const tooltipLeft = Math.min(Math.max((cursorX / width) * 100, 20), 80)

    return (
        <div className="flex flex-col gap-3 rounded-[var(--radius-surface-inner)] bg-card px-4 py-4 shadow-soft sm:px-6">
            <div
                data-testid={`compare-chart-${id}-legend`}
                className="flex flex-wrap gap-x-4 gap-y-1 text-sm"
            >
                {RUNS.map((run) => (
                    <span key={run} className="flex items-center gap-2">
                        <RunMarker run={run} />
                        {dates[run]}
                    </span>
                ))}
            </div>
            <div ref={ref} className="relative">
                <svg
                    data-testid={`compare-chart-${id}-plot`}
                    role="img"
                    tabIndex={0}
                    aria-label={summary}
                    viewBox={`0 0 ${width} ${HEIGHT}`}
                    className="h-[220px] w-full cursor-crosshair touch-pan-y select-none overflow-visible rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    onPointerDown={(event) => {
                        event.currentTarget.setPointerCapture?.(event.pointerId)
                        pointAt(event)
                    }}
                    onPointerMove={pointAt}
                    onPointerLeave={(event) => {
                        if (event.pointerType !== 'touch') onCursorChange(null)
                    }}
                    onKeyDown={moveWithKeys}
                >
                    {axis.ticks.map((tick) => (
                        <g key={tick}>
                            <line
                                x1={PAD.left}
                                x2={width - PAD.right}
                                y1={axis.sy(tick)}
                                y2={axis.sy(tick)}
                                stroke="var(--color-hairline)"
                            />
                            <text
                                data-testid={`compare-chart-${id}-tick`}
                                x={PAD.left - 8}
                                y={axis.sy(tick)}
                                textAnchor="end"
                                dominantBaseline="central"
                                className="fill-muted-foreground font-mono text-[11px]"
                            >
                                {config.axis(tick)}
                            </text>
                        </g>
                    ))}

                    {distanceTicks.map((km) => (
                        <g key={km}>
                            <line
                                x1={sx(km)}
                                x2={sx(km)}
                                y1={PAD.top}
                                y2={BASELINE}
                                stroke="var(--color-hairline)"
                            />
                            <text
                                x={sx(km)}
                                y={BASELINE + 18}
                                textAnchor="middle"
                                className="fill-muted-foreground font-mono text-[11px]"
                            >
                                {km === distanceTicks.at(-1) ? `${km} km` : km}
                            </text>
                        </g>
                    ))}

                    {RUNS.map((run) => (
                        <g key={run} data-testid={`compare-chart-${id}-${run}-line`}>
                            {segmentPaths(seriesOf[run], key, sx, axis.sy).map((d) => (
                                <path
                                    key={d}
                                    d={d}
                                    fill="none"
                                    stroke={RUN_LINES[run].color}
                                    strokeDasharray={RUN_LINES[run].dash}
                                    strokeWidth="2"
                                    strokeLinejoin="round"
                                />
                            ))}
                        </g>
                    ))}

                    {cursorKm !== null && (
                        <g pointerEvents="none">
                            <line
                                x1={cursorX}
                                x2={cursorX}
                                y1={PAD.top}
                                y2={BASELINE}
                                stroke="var(--color-ink)"
                                strokeWidth="1.5"
                            />
                            {RUNS.map((run) => {
                                const value = valueAtKm(seriesOf[run], key, cursorKm)
                                return value === null ? null : (
                                    <circle
                                        key={run}
                                        cx={cursorX}
                                        cy={axis.sy(value)}
                                        r="4"
                                        fill={RUN_LINES[run].color}
                                    />
                                )
                            })}
                        </g>
                    )}
                </svg>

                {cursorKm !== null && (
                    <div
                        data-testid={`compare-chart-${id}-tooltip`}
                        role="status"
                        className="pointer-events-none absolute top-0 -translate-x-1/2 -translate-y-[calc(100%-0.25rem)] rounded-xl border bg-popover px-3 py-2 text-xs whitespace-nowrap text-popover-foreground shadow-md"
                        style={{ left: `${tooltipLeft}%` }}
                    >
                        <p
                            data-testid={`compare-chart-${id}-tooltip-distance`}
                            className="font-mono"
                        >
                            {cursorKm.toFixed(1)} km
                        </p>
                        {RUNS.map((run) => (
                            <p
                                key={run}
                                data-testid={`compare-chart-${id}-tooltip-${run}`}
                                className="flex items-center gap-1.5"
                            >
                                <RunMarker run={run} />
                                {dates[run]}{' '}
                                {config.format(valueAtKm(seriesOf[run], key, cursorKm))}
                            </p>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
