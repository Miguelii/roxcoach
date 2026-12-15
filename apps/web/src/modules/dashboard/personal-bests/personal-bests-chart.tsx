'use client'

import { createContext, memo, type PointerEvent, useContext, useState } from 'react'
import {
    CartesianGrid,
    ComposedChart,
    Line,
    ReferenceLine,
    ResponsiveContainer,
    Scatter,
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
    monthTicks,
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
    size?: { width: number; height: number }
}

type ChartPoint = { x: number; y: number; id: string; readout: string; marker: PointMarker }

type MarkerSlot = { cx?: number; cy?: number; index?: number }

type ShowPoint = (id: string | null) => void

type MarkerProps = MarkerSlot & { payload?: ChartPoint }

const MIN_PADDING_S = 10
const PADDING_SHARE = 0.03
const ROUND_TO_S = 10
const TAP_RADIUS = 22
const ShowPointContext = createContext<ShowPoint>(() => {})

const toMs = (date: string) => Date.parse(`${date}T00:00:00Z`)

const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10)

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

const chartPointOf = (point: PersonalBestDTO['points'][number]): ChartPoint => {
    const marker = markerOf(point)
    return {
        x: toMs(point.date),
        y: point.timeS,
        id: `${point.kind}-${point.activityId}-${point.date}-${point.timeS}`,
        readout: `${formatResultDate(point.date)}, ${formatClock(point.timeS) ?? '-'}, ${POINT_MARKER_LABELS[marker]}`,
        marker,
    }
}

function usePointerHandlers(id: string | undefined) {
    const show = useContext(ShowPointContext)
    const pick = () => show(id ?? null)
    return {
        onClick: pick,
        onPointerEnter: pick,
        onPointerLeave: (event: PointerEvent) => {
            if (event.pointerType === 'mouse') show(null)
        },
    }
}

function TapArea({ cx, cy, index, payload }: MarkerProps) {
    const handlers = usePointerHandlers(payload?.id)
    if (cx === undefined || cy === undefined) return <g />
    return (
        <circle
            data-testid={`personal-bests-hit-${index}`}
            cx={cx}
            cy={cy}
            r={TAP_RADIUS}
            fill="transparent"
            {...handlers}
        />
    )
}

function ResultMarker({ cx, cy, index, payload }: MarkerProps) {
    const show = useContext(ShowPointContext)
    const handlers = usePointerHandlers(payload?.id)
    if (cx === undefined || cy === undefined || payload === undefined) return <g />
    return (
        <g
            data-testid={`personal-bests-point-${index}`}
            role="button"
            tabIndex={0}
            aria-label={payload.readout}
            className="cursor-pointer outline-none focus-visible:[&>*]:stroke-ring focus-visible:[&>*]:stroke-[3px]"
            onFocus={() => show(payload.id)}
            onBlur={() => show(null)}
            {...handlers}
        >
            <PersonalBestMarker marker={payload.marker} x={cx} y={cy} />
        </g>
    )
}

// The time axis is reversed: a lower time is faster, so faster sits higher.
// Memoized so showing a result never re-renders the plot: Recharts would replace the marker nodes and
// drop the keyboard focus.
const Plot = memo(function Plot({ item, from, to, size }: Props) {
    const reduceMotion = usePrefersReducedMotion()
    const steps = recordSteps(item, from, to).map((step) => ({ x: toMs(step.date), y: step.timeS }))
    const points = item.points.map(chartPointOf)
    const goalS = item.goal?.targetTimeS ?? null
    const [low, high] = timeDomain([
        ...points.map((point) => point.y),
        ...steps.map((step) => step.y),
        ...(goalS === null ? [] : [goalS]),
    ])

    return (
        <ResponsiveContainer width={size?.width ?? '100%'} height={size?.height ?? '100%'}>
            <ComposedChart
                accessibilityLayer={false}
                margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
            >
                <CartesianGrid vertical={false} stroke={GRID_COLOR} />
                <XAxis
                    type="number"
                    dataKey="x"
                    ticks={monthTicks(from, to)}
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
                    shape={TapArea}
                    isAnimationActive={false}
                />
                <Scatter
                    data={points}
                    dataKey="y"
                    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- shape is the Recharts Scatter prop that draws a custom marker
                    shape={ResultMarker}
                    isAnimationActive={!reduceMotion}
                />
            </ComposedChart>
        </ResponsiveContainer>
    )
})

export function PersonalBestsChart(props: Props) {
    const [activeId, setActiveId] = useState<string | null>(null)
    const active = props.item.points.map(chartPointOf).find((point) => point.id === activeId)

    return (
        <ShowPointContext value={setActiveId}>
            <div className="flex h-full flex-col">
                <div className="min-h-0 flex-1">
                    <Plot {...props} />
                </div>
                <p
                    data-testid="personal-bests-readout"
                    aria-live="polite"
                    className="min-h-5 text-center text-xs text-foreground tabular-nums"
                >
                    {active?.readout}
                </p>
            </div>
        </ShowPointContext>
    )
}
