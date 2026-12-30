'use client'

import {
    Bar,
    BarChart,
    CartesianGrid,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts'
import { HR_ZONES } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { IntensityWeekDTO } from '@roxcoach/bff/modules/training/types/progress'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
import { ZONE_STYLES } from '@/lib/constants'
import { bucketLabel, dateRangeLabel } from '@/modules/dashboard-progress/utils/progress.utils'
import {
    AXIS_COLOR,
    GRID_COLOR,
} from '@/modules/dashboard-progress/constants/series-styles.constants'

type Props = {
    weeks: IntensityWeekDTO[]
}

const PERCENT_TICKS = [0, 20, 40, 60, 80, 100]
const EASY_GUIDELINE_PERCENT = 80
const STACK_FROM_TOP = HR_ZONES.map(({ label }) => label).toReversed()

const formatPercent = (value: number) => `${value}%`

export function TrainingIntensityChart({ weeks }: Props) {
    const reduceMotion = usePrefersReducedMotion()
    const data = weeks.map(({ start, from, to, shares }) => ({
        label: bucketLabel(start, 'week'),
        range: dateRangeLabel(from, to),
        ...shares,
    }))

    return (
        <ResponsiveContainer width="100%" height="100%">
            <BarChart
                data={data}
                accessibilityLayer
                barCategoryGap="12%"
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            >
                <CartesianGrid vertical={false} stroke={GRID_COLOR} />
                <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                    tick={{ fill: AXIS_COLOR, fontSize: 11 }}
                />
                <YAxis
                    domain={[0, 100]}
                    ticks={PERCENT_TICKS}
                    width={44}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatPercent}
                    tick={{ fill: AXIS_COLOR, fontSize: 11 }}
                />
                <Tooltip
                    cursor={{ fill: 'var(--color-muted)', opacity: 0.5 }}
                    contentStyle={{
                        background: 'var(--color-card)',
                        border: '1px solid var(--color-hairline)',
                        borderRadius: 12,
                        fontSize: 12,
                    }}
                    itemStyle={{ color: 'var(--color-ink)' }}
                    itemSorter={({ name }) => STACK_FROM_TOP.indexOf(String(name))}
                    labelFormatter={(label, payload) => payload[0]?.payload.range ?? label}
                    formatter={(value) => formatPercent(Number(value))}
                />
                {HR_ZONES.map(({ zone, label }) => (
                    <Bar
                        key={zone}
                        dataKey={String(zone)}
                        name={label}
                        stackId="intensity"
                        fill={ZONE_STYLES[zone].color}
                        maxBarSize={28}
                        isAnimationActive={!reduceMotion}
                    />
                ))}
                <ReferenceLine
                    data-testid="easy-guideline-outline"
                    y={EASY_GUIDELINE_PERCENT}
                    stroke="var(--color-card)"
                    strokeWidth={5}
                />
                <ReferenceLine
                    data-testid="easy-guideline"
                    y={EASY_GUIDELINE_PERCENT}
                    stroke="var(--color-ink)"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                />
            </BarChart>
        </ResponsiveContainer>
    )
}
