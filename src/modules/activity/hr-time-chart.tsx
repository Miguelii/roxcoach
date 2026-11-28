'use client'

import { useId, useState } from 'react'
import type { PointerEvent } from 'react'
import {
    HR_ZONES,
    zoneOfHeartRate,
    type HrZoneBounds,
} from '@/_bff/core/constants/hr-zones.constants'
import { MAX_SAMPLE_GAP_S } from '@/_bff/core/constants/progress.constants'
import { formatClock } from '@/_bff/core/utils/formatters.utils'
import type { HrSeriesDTO, HrSeriesPoint } from '@/_bff/modules/training/types/progress'
import { ZONE_STYLES } from '@/lib/constants'
import { hrChartLabel, splitAtGaps } from '@/modules/activity/hr-utils'
import { niceTicks, smoothPath } from '@/modules/activity/run-chart-utils'

type Props = {
    series: HrSeriesDTO
    zoneBounds: HrZoneBounds[] | null
    avgBpm: number
    peakBpm: number
}

type Band = { zone: HrZoneBounds['zone']; top: number; bottom: number }

type Cursor = { point: HrSeriesPoint; x: number; y: number }

const DASH = '-'
const WIDTH = 640
const HEIGHT = 250
const PAD = { top: 12, right: 12, bottom: 30, left: 52 }
const COLOR = 'var(--color-destructive)'
const BPM_STEP = 10
// A band thinner than its 10 px label would overlap the next one, so it stays unlabelled.
const MIN_BAND_LABEL_PX = 12
const MAX_TIME_TICKS = 5
const TIME_STEPS_S = [30, 60, 120, 300, 600, 900, 1200, 1800, 3600, 7200]

// The smallest round step that keeps the time axis at about five labels.
function timeTicks(endS: number): number[] {
    const step =
        TIME_STEPS_S.find((candidate) => endS / candidate <= MAX_TIME_TICKS) ?? TIME_STEPS_S.at(-1)!
    const ticks: number[] = []
    for (let s = 0; s <= endS; s += step) ticks.push(s)
    return ticks
}

function nearestPoint(points: HrSeriesPoint[], offsetS: number): HrSeriesPoint {
    let low = 0
    let high = points.length - 1
    while (high - low > 1) {
        const mid = Math.floor((low + high) / 2)
        if (points[mid]![0] < offsetS) low = mid
        else high = mid
    }
    const before = points[low]!
    const after = points[high]!
    return offsetS - before[0] <= after[0] - offsetS ? before : after
}

// Heart rate over the elapsed time of the session, with the athlete's zones behind the curve.
// Press or drag on it to read the heart rate at that moment.
export function HrTimeChart({ series, zoneBounds, avgBpm, peakBpm }: Props) {
    const gradientId = useId()
    const [cursor, setCursor] = useState<Cursor | null>(null)
    const { points } = series
    if (points.length < 2) return null

    const bpms = points.map(([, bpm]) => bpm)
    const ticks = niceTicks(
        Math.min(...bpms) - BPM_STEP * 0.5,
        Math.max(...bpms) + BPM_STEP * 0.5,
        BPM_STEP
    )
    const yMin = ticks[0]!
    const yMax = ticks.at(-1)!
    const endS = points.at(-1)![0]

    const plotW = WIDTH - PAD.left - PAD.right
    const plotH = HEIGHT - PAD.top - PAD.bottom
    const sx = (offsetS: number) => PAD.left + (offsetS / endS) * plotW
    const sy = (bpm: number) => PAD.top + (1 - (bpm - yMin) / (yMax - yMin)) * plotH
    const baseline = PAD.top + plotH

    const bands: Band[] = (zoneBounds ?? []).flatMap((bound) => {
        const from = Math.max(bound.fromBpm, yMin)
        const to = Math.min(bound.toBpm === null ? yMax : bound.toBpm + 1, yMax)
        return to > from ? [{ zone: bound.zone, top: sy(to), bottom: sy(from) }] : []
    })

    const pieces = splitAtGaps(points, MAX_SAMPLE_GAP_S).map((piece) => {
        const scaled = piece.map(([offsetS, bpm]) => ({ x: sx(offsetS), y: sy(bpm) }))
        const line = smoothPath(scaled)
        const first = scaled[0]!
        const last = scaled.at(-1)!
        return {
            scaled,
            line,
            area: `${line}L${last.x},${baseline}L${first.x},${baseline}Z`,
        }
    })

    const readAt = (event: PointerEvent<SVGSVGElement>) => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (!(rect.width > 0)) return
        const x = ((event.clientX - rect.left) / rect.width) * WIDTH
        const offsetS = Math.min(Math.max(((x - PAD.left) / plotW) * endS, 0), endS)
        const point = nearestPoint(points, offsetS)
        setCursor({ point, x: sx(point[0]), y: sy(point[1]) })
    }

    const cursorZone =
        cursor && zoneBounds
            ? HR_ZONES.find((zone) => zone.zone === zoneOfHeartRate(cursor.point[1], zoneBounds))
            : undefined
    const tooltipLeft = cursor ? Math.min(Math.max((cursor.x / WIDTH) * 100, 14), 86) : 0

    return (
        <div className="relative">
            <svg
                data-testid="hr-chart"
                role="img"
                aria-label={hrChartLabel(endS, avgBpm, peakBpm)}
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                className="h-auto w-full cursor-crosshair touch-pan-y select-none overflow-visible"
                onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId)
                    readAt(event)
                }}
                onPointerMove={readAt}
                onPointerLeave={(event) => {
                    if (event.pointerType === 'mouse') setCursor(null)
                }}
            >
                <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={COLOR} stopOpacity="0.45" />
                        <stop offset="100%" stopColor={COLOR} stopOpacity="0.08" />
                    </linearGradient>
                </defs>

                {bands.map((band) => (
                    <g key={band.zone} data-testid={`hr-chart-band-${band.zone}`}>
                        <rect
                            x={PAD.left}
                            y={band.top}
                            width={plotW}
                            height={band.bottom - band.top}
                            fill={ZONE_STYLES[band.zone].color}
                            fillOpacity="0.1"
                        />
                        {band.bottom - band.top >= MIN_BAND_LABEL_PX && (
                            <text
                                data-testid={`hr-chart-band-label-${band.zone}`}
                                x={PAD.left + 6}
                                y={(band.top + band.bottom) / 2}
                                dominantBaseline="central"
                                className="fill-muted-foreground font-mono text-[10px]"
                            >
                                Z{band.zone}
                            </text>
                        )}
                    </g>
                ))}

                {ticks.map((tick) => (
                    <g key={tick}>
                        <line
                            x1={PAD.left}
                            x2={WIDTH - PAD.right}
                            y1={sy(tick)}
                            y2={sy(tick)}
                            stroke="var(--color-hairline)"
                        />
                        <text
                            x={PAD.left - 10}
                            y={sy(tick)}
                            textAnchor="end"
                            dominantBaseline="central"
                            className="fill-muted-foreground font-mono text-[11px]"
                        >
                            {tick}
                        </text>
                    </g>
                ))}

                {timeTicks(endS).map((offsetS, index) => (
                    <text
                        key={offsetS}
                        data-testid={`hr-chart-tick-x-${index}`}
                        x={sx(offsetS)}
                        y={baseline + 18}
                        textAnchor={index === 0 ? 'start' : 'middle'}
                        className="fill-muted-foreground font-mono text-[11px]"
                    >
                        {formatClock(offsetS)}
                    </text>
                ))}

                <text
                    x={PAD.left - 10}
                    y={baseline + 18}
                    textAnchor="end"
                    className="fill-muted-foreground font-mono text-[11px]"
                >
                    bpm
                </text>

                {pieces.map((piece, index) => (
                    <g key={piece.line} data-testid={`hr-chart-piece-${index}`}>
                        {piece.scaled.length === 1 ? (
                            <circle
                                cx={piece.scaled[0]!.x}
                                cy={piece.scaled[0]!.y}
                                r="2"
                                fill={COLOR}
                            />
                        ) : (
                            <>
                                <path d={piece.area} fill={`url(#${gradientId})`} />
                                <path
                                    d={piece.line}
                                    fill="none"
                                    stroke={COLOR}
                                    strokeWidth="2"
                                    strokeLinejoin="round"
                                    strokeLinecap="round"
                                />
                            </>
                        )}
                    </g>
                ))}

                {cursor && (
                    <g pointerEvents="none">
                        <line
                            x1={cursor.x}
                            x2={cursor.x}
                            y1={PAD.top}
                            y2={baseline}
                            stroke="var(--color-ink)"
                            strokeWidth="2"
                        />
                        <circle cx={cursor.x} cy={cursor.y} r="5" fill="var(--color-ink)" />
                    </g>
                )}
            </svg>

            {cursor && (
                <div
                    data-testid="hr-chart-tooltip"
                    role="status"
                    className="pointer-events-none absolute top-0 -translate-x-1/2 -translate-y-[calc(100%-0.25rem)] rounded-2xl bg-ink px-4 py-2 text-paper shadow-soft"
                    style={{ left: `${tooltipLeft}%` }}
                >
                    <p className="display text-xl leading-tight">{cursor.point[1]} bpm</p>
                    <p className="text-xs opacity-85">
                        {formatClock(cursor.point[0]) ?? DASH}
                        {cursorZone && ` · ${cursorZone.label} ${cursorZone.name}`}
                    </p>
                </div>
            )}
        </div>
    )
}
