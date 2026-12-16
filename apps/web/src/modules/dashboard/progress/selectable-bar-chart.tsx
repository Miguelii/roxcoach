'use client'

import {
    Bar,
    CartesianGrid,
    Cell,
    ComposedChart,
    Line,
    Rectangle,
    ReferenceLine,
    ResponsiveContainer,
    XAxis,
    YAxis,
} from 'recharts'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
import {
    AVERAGE_COLOR,
    AXIS_COLOR,
    GOAL_COLOR,
    GRID_COLOR,
} from '@/modules/dashboard/progress/series-styles'

export type BarPoint = {
    label: string
    value: number
    isSelected: boolean
    isPartial?: boolean
    average?: number | null
}

type Props = {
    data: BarPoint[]
    onSelect: (index: number) => void
    formatAxis: (value: number) => string
    goal?: number | null
}

const MARGIN = { top: 8, right: 4, bottom: 0, left: 0 }
const SELECTED_COLOR = 'var(--color-ink)'
const MUTED_COLOR = 'color-mix(in srgb, var(--color-ink) 22%, transparent)'

const barFill = ({ isSelected, isPartial = false }: BarPoint) => {
    if (isPartial) return isSelected ? MUTED_COLOR : 'transparent'
    return isSelected ? SELECTED_COLOR : MUTED_COLOR
}

const TAP_COLUMN = { fill: 'transparent', cursor: 'pointer', 'data-testid': 'chart-column' }

export const goalAxisTop = (dataMax: number, goal: number) => Math.max(dataMax, goal)

// Without a goal the axis keeps its rounded automatic top; with one it stretches to show the line.
export const valueAxisDomain = (
    goal: number | null
): [number, 'auto' | ((dataMax: number) => number)] =>
    goal === null ? [0, 'auto'] : [0, (dataMax: number) => goalAxisTop(dataMax, goal)]

export function SelectableBarChart({ data, onSelect, formatAxis, goal = null }: Props) {
    const reduceMotion = usePrefersReducedMotion()
    const averages = data.filter(({ average }) => average != null).length

    return (
        <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} accessibilityLayer margin={MARGIN} barCategoryGap="18%">
                <CartesianGrid vertical={false} stroke={GRID_COLOR} />
                <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={20}
                    tick={{ fill: AXIS_COLOR, fontSize: 11 }}
                />
                <YAxis
                    orientation="right"
                    domain={valueAxisDomain(goal)}
                    width={34}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tickFormatter={formatAxis}
                    tick={{ fill: AXIS_COLOR, fontSize: 11 }}
                />
                <Bar
                    dataKey="value"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                    style={{ cursor: 'pointer' }}
                    onClick={(_bar, index) => onSelect(index)}
                    background={TAP_COLUMN}
                    // Recharts drops the column of a zero unless the bar has its own shape, and an
                    // empty week must take a tap too.
                    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- the name of the Recharts prop
                    shape={<Rectangle />}
                    isAnimationActive={!reduceMotion}
                >
                    {data.map((point) => (
                        <Cell
                            key={point.label}
                            fill={barFill(point)}
                            stroke={point.isPartial ? SELECTED_COLOR : undefined}
                            strokeDasharray={point.isPartial ? '4 3' : undefined}
                        />
                    ))}
                </Bar>
                {averages === 0 ? null : (
                    <Line
                        dataKey="average"
                        stroke={AVERAGE_COLOR}
                        strokeWidth={2.5}
                        // A single average has no line to draw, so it shows as a point.
                        dot={averages === 1 ? { r: 3, fill: AVERAGE_COLOR } : false}
                        activeDot={false}
                        connectNulls={false}
                        style={{ pointerEvents: 'none' }}
                        isAnimationActive={!reduceMotion}
                    />
                )}
                {goal === null ? null : (
                    <ReferenceLine
                        y={goal}
                        stroke={GOAL_COLOR}
                        strokeDasharray="6 4"
                        strokeWidth={2}
                        ifOverflow="extendDomain"
                    />
                )}
            </ComposedChart>
        </ResponsiveContainer>
    )
}
