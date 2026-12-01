'use client'

import { useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { formatClock, formatPaceSeconds, formatSpeed } from '@/_bff/core/utils/formatters.utils'
import { Switch } from '@/components/ui/switch'
import { kmTicks, niceTicks, smoothPath } from '@/modules/activity/run-chart-utils'
import {
    DASH,
    formatHr,
    SERIES_CONFIG as CONFIG,
    type Measure,
    type SeriesConfig,
    type SeriesId,
} from '@/modules/activity/track-chart-config'
import { hasSeries, nearestIndexAtKm, type TrackSeriesPoint } from '@/modules/activity/track-utils'

type Props = {
    series: TrackSeriesPoint[]
    measure?: Measure
    avgPaceSPerKm: number | null
    avgSpeedMps?: number | null
    avgHr: number | null
    cursorIndex: number | null
    onCursorChange: (index: number | null) => void
}

type Axis = { ticks: number[]; sy: (value: number) => number }

const WIDTH = 640
const HEIGHT = 250
const PAD = { top: 12, right: 52, bottom: 30, left: 52 }
const PLOT_W = WIDTH - PAD.left - PAD.right
const PLOT_H = HEIGHT - PAD.top - PAD.bottom
const BASELINE = PAD.top + PLOT_H
const KEY_STEPS = new Map([
    ['ArrowRight', 1],
    ['ArrowLeft', -1],
])
const KM_FORMATTER = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
})

function buildAxis(values: number[], config: SeriesConfig): Axis {
    const ticks = niceTicks(
        Math.min(...values) - config.step * 0.5,
        Math.max(...values) + config.step * 0.5,
        config.step
    )
    const min = ticks[0]!
    const max = ticks.at(-1)!
    const sy = (value: number) => {
        const unit = (value - min) / (max - min || 1)
        return PAD.top + (config.invert ? unit : 1 - unit) * PLOT_H
    }
    return { ticks, sy }
}

// One path per run of points with a value, so a gap (no speed, no heart rate) breaks the line.
function segmentPaths(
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

// Pace and heart rate over the distance of a run. The cursor is controlled by the parent, which
// links it to the map dot.
export function RunTrackChart({
    series,
    measure = 'pace',
    avgPaceSPerKm,
    avgSpeedMps = null,
    avgHr,
    cursorIndex,
    onCursorChange,
}: Props) {
    const seriesIds: SeriesId[] = [measure, 'hr']
    const available: Record<SeriesId, boolean> = {
        pace: measure === 'pace' && hasSeries(series, 'paceSPerKm'),
        speed: measure === 'speed' && hasSeries(series, 'speedKmh'),
        hr: hasSeries(series, 'hr'),
    }
    const [visible, setVisible] = useState<Record<SeriesId, boolean>>({
        pace: true,
        speed: true,
        hr: true,
    })

    if (!available[measure] && !available.hr) return null

    const shown = seriesIds.filter((id) => available[id] && visible[id])
    const totalKm = Math.max(series.at(-1)?.km ?? 0, 0.01)
    const sx = (km: number) => PAD.left + (km / totalKm) * PLOT_W
    const axes: Partial<Record<SeriesId, Axis>> = {}
    for (const id of shown) {
        const values = series.flatMap((point) => point[CONFIG[id].key] ?? [])
        axes[id] = buildAxis(values, CONFIG[id])
    }
    const gridAxis = axes[measure] ?? axes.hr
    const cursor = cursorIndex === null ? null : (series[cursorIndex] ?? null)
    const averages: Record<SeriesId, string> = {
        pace: formatPaceSeconds(avgPaceSPerKm) ?? DASH,
        speed: formatSpeed(avgSpeedMps) ?? DASH,
        hr: formatHr(avgHr),
    }

    const pointAt = (event: PointerEvent<SVGSVGElement>) => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.width === 0) return
        const x = ((event.clientX - rect.left) / rect.width) * WIDTH
        const km = ((x - PAD.left) / PLOT_W) * totalKm
        onCursorChange(nearestIndexAtKm(series, km))
    }

    const moveWithKeys = (event: KeyboardEvent<SVGSVGElement>) => {
        const step = KEY_STEPS.get(event.key) ?? 0
        if (step === 0) return
        event.preventDefault()
        const from = cursorIndex ?? (step > 0 ? -1 : series.length)
        onCursorChange(Math.min(Math.max(from + step, 0), series.length - 1))
    }

    const toggle = (id: SeriesId, checked: boolean) =>
        setVisible((current) => ({ ...current, [id]: checked }))

    const cursorX = cursor === null ? 0 : sx(cursor.km)
    const tooltipLeft = Math.min(Math.max((cursorX / WIDTH) * 100, 16), 84)

    return (
        <section
            data-testid="run-track-chart"
            aria-label={`${CONFIG[measure].label} and heart rate`}
            className="space-y-4"
        >
            <div className="relative">
                <svg
                    data-testid="run-track-chart-plot"
                    role="img"
                    tabIndex={0}
                    aria-label={`${CONFIG[measure].label} and heart rate over the distance. Average ${CONFIG[measure].label.toLowerCase()} ${averages[measure]}, average heart rate ${averages.hr}.`}
                    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                    className="h-auto w-full cursor-crosshair touch-pan-y select-none overflow-visible rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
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
                    {gridAxis?.ticks.map((tick) => (
                        <line
                            key={tick}
                            x1={PAD.left}
                            x2={WIDTH - PAD.right}
                            y1={gridAxis.sy(tick)}
                            y2={gridAxis.sy(tick)}
                            stroke="var(--color-hairline)"
                        />
                    ))}

                    {shown.map((id) =>
                        axes[id]!.ticks.map((tick) => (
                            <text
                                key={`${id}-${tick}`}
                                x={id === measure ? PAD.left - 10 : WIDTH - PAD.right + 10}
                                y={axes[id]!.sy(tick)}
                                textAnchor={id === measure ? 'end' : 'start'}
                                dominantBaseline="central"
                                className="fill-muted-foreground font-mono text-[11px]"
                            >
                                {CONFIG[id].axis(tick)}
                            </text>
                        ))
                    )}

                    {kmTicks(totalKm).map((km) => (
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
                                {km} km
                            </text>
                        </g>
                    ))}

                    {shown.map((id) => (
                        <g key={id} data-testid={`run-track-chart-${id}-line`}>
                            {segmentPaths(series, CONFIG[id].key, sx, axes[id]!.sy).map((d) => (
                                <path
                                    key={d}
                                    d={d}
                                    fill="none"
                                    stroke={CONFIG[id].color}
                                    strokeWidth="2"
                                    strokeLinejoin="round"
                                    strokeLinecap="round"
                                />
                            ))}
                        </g>
                    ))}

                    {cursor && (
                        <g pointerEvents="none">
                            <line
                                x1={cursorX}
                                x2={cursorX}
                                y1={PAD.top}
                                y2={BASELINE}
                                stroke="var(--color-ink)"
                                strokeWidth="1.5"
                            />
                            {shown.map((id) => {
                                const value = cursor[CONFIG[id].key]
                                if (value === null) return null
                                return (
                                    <circle
                                        key={id}
                                        cx={cursorX}
                                        cy={axes[id]!.sy(value)}
                                        r="4"
                                        fill={CONFIG[id].color}
                                    />
                                )
                            })}
                        </g>
                    )}
                </svg>

                {cursor && (
                    <div
                        data-testid="run-track-chart-tooltip"
                        role="status"
                        className="pointer-events-none absolute top-0 -translate-x-1/2 -translate-y-[calc(100%-0.25rem)] rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
                        style={{ left: `${tooltipLeft}%` }}
                    >
                        <p data-testid="run-track-chart-tooltip-time" className="font-mono">
                            {formatClock(cursor.offsetS)}
                        </p>
                        <p data-testid="run-track-chart-tooltip-distance">
                            {KM_FORMATTER.format(cursor.km)} km
                        </p>
                        {seriesIds.map((id) =>
                            available[id] ? (
                                <p key={id} data-testid={`run-track-chart-tooltip-${id}`}>
                                    {CONFIG[id].label} {CONFIG[id].format(cursor[CONFIG[id].key])}
                                </p>
                            ) : null
                        )}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-[auto_repeat(2,minmax(0,1fr))] items-center gap-x-6 gap-y-2 text-sm">
                <span />
                {seriesIds.map((id) =>
                    available[id] ? (
                        <label key={id} className="flex items-center gap-2">
                            <Switch
                                data-testid={`run-track-chart-${id}-switch`}
                                checked={visible[id]}
                                disabled={visible[id] && shown.length === 1}
                                onCheckedChange={(checked) => toggle(id, checked)}
                            />
                            <span className="flex items-center gap-1.5">
                                <span
                                    aria-hidden="true"
                                    className="size-2 rounded-full"
                                    style={{ backgroundColor: CONFIG[id].color }}
                                />
                                {CONFIG[id].label}
                            </span>
                        </label>
                    ) : (
                        <span key={id} />
                    )
                )}
                <span className="text-muted-foreground">Avg</span>
                {seriesIds.map((id) =>
                    available[id] ? (
                        <span
                            key={id}
                            data-testid={`run-track-chart-avg-${id}`}
                            className="font-mono tabular-nums"
                        >
                            {averages[id]}
                        </span>
                    ) : (
                        <span key={id} />
                    )
                )}
            </div>
        </section>
    )
}
