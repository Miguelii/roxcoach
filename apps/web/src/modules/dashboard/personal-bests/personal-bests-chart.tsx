'use client'

import {
    CartesianGrid,
    ComposedChart,
    Line,
    ReferenceLine,
    ResponsiveContainer,
    Scatter,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts'
import { formatClock } from '@roxcoach/bff/core/utils/formatters.utils'
import type { PersonalBestDTO } from '@roxcoach/bff/modules/training/types/progress'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
import {
    PersonalBestMarker,
    POINT_MARKER_LABELS,
    type PointMarker,
} from '@/modules/dashboard/personal-bests/personal-best-marker'
import {
    formatResultDate,
    recordSteps,
} from '@/modules/dashboard/personal-bests/personal-bests-utils'
import { bucketLabel } from '@/modules/dashboard/progress/progress-utils'
import {
    AXIS_COLOR,
    GOAL_COLOR,
    GRID_COLOR,
    PACE_COLOR,
} from '@/modules/dashboard/progress/series-styles'

type Props = {
    item: PersonalBestDTO
    from: string
    to: string
}

type ChartPoint = { x: number; y: number; dateLabel: string; marker: PointMarker }

type MarkerSlot = { cx: number | undefined; cy: number | undefined; index: number }

const MIN_PADDING_S = 10
const PADDING_SHARE = 0.03
const ROUND_TO_S = 10

const toMs = (date: string) => Date.parse(`${date}T00:00:00Z`)

const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10)

const isPointMarker = (value: unknown): value is PointMarker =>
    value === 'newBest' || value === 'otherRun' || value === 'race'

const markerOf = (point: PersonalBestDTO['points'][number]): PointMarker => {
    if (point.kind === 'race') return 'race'
    return point.isNewBest ? 'newBest' : 'otherRun'
}

const timeDomain = (values: number[]): [number, number] => {
    const min = Math.min(...values)
    const max = Math.max(...values)
    const padding = Math.max(MIN_PADDING_S, Math.round(max * PADDING_SHARE))
    return [
        Math.floor((min - padding) / ROUND_TO_S) * ROUND_TO_S,
        Math.ceil((max + padding) / ROUND_TO_S) * ROUND_TO_S,
    ]
}

function drawResultMarker(points: ChartPoint[]) {
    return function ResultMarker({ cx, cy, index }: MarkerSlot) {
        const point = points[index]
        if (cx === undefined || cy === undefined || point === undefined) return <g />
        return <PersonalBestMarker marker={point.marker} x={cx} y={cy} />
    }
}

// The time axis is reversed: a lower time is faster, so faster sits higher.
export function PersonalBestsChart({ item, from, to }: Props) {
    const reduceMotion = usePrefersReducedMotion()
    const steps = recordSteps(item, from, to).map((step) => ({ x: toMs(step.date), y: step.timeS }))
    const points: ChartPoint[] = item.points.map((point) => ({
        x: toMs(point.date),
        y: point.timeS,
        dateLabel: formatResultDate(point.date),
        marker: markerOf(point),
    }))
    const goalS = item.goal?.targetTimeS ?? null
    const [low, high] = timeDomain([
        ...points.map((point) => point.y),
        ...steps.map((step) => step.y),
        ...(goalS === null ? [] : [goalS]),
    ])

    return (
        <ResponsiveContainer width="100%" height="100%">
            <ComposedChart accessibilityLayer margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID_COLOR} />
                <XAxis
                    type="number"
                    dataKey="x"
                    scale="time"
                    domain={[toMs(from), toMs(to)]}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                    tickFormatter={(value: number) => bucketLabel(isoDate(value), 'month')}
                    tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                />
                <YAxis
                    type="number"
                    dataKey="y"
                    reversed
                    domain={[low, high]}
                    allowDecimals={false}
                    width={56}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: number) => formatClock(value) ?? ''}
                    tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                />
                <Tooltip
                    shared={false}
                    contentStyle={{
                        background: 'var(--color-card)',
                        border: '1px solid var(--color-hairline)',
                        borderRadius: 12,
                        fontSize: 12,
                    }}
                    labelFormatter={(_label, payload) =>
                        String(payload[0]?.payload?.dateLabel ?? '')
                    }
                    formatter={(value, _name, entry) => {
                        const marker: unknown = entry.payload?.marker
                        return [
                            formatClock(Number(value)) ?? '-',
                            isPointMarker(marker) ? POINT_MARKER_LABELS[marker] : 'Record',
                        ]
                    }}
                />
                {goalS === null ? null : (
                    <ReferenceLine
                        y={goalS}
                        stroke={GOAL_COLOR}
                        strokeDasharray="6 4"
                        strokeWidth={2}
                        label={{
                            value: `Goal ${formatClock(goalS) ?? ''}`,
                            position: 'insideBottomRight',
                            fill: GOAL_COLOR,
                            fontSize: 12,
                        }}
                    />
                )}
                <Line
                    data={steps}
                    dataKey="y"
                    type="stepAfter"
                    stroke={PACE_COLOR}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={false}
                    tooltipType="none"
                    isAnimationActive={!reduceMotion}
                />
                <Scatter
                    data={points}
                    dataKey="y"
                    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- shape is the Recharts Scatter prop that draws a custom marker
                    shape={drawResultMarker(points)}
                    isAnimationActive={!reduceMotion}
                />
            </ComposedChart>
        </ResponsiveContainer>
    )
}
