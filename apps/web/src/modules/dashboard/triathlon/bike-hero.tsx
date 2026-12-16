'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useState } from 'react'
import type { WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { formatDuration, formatKmNumber } from '@roxcoach/bff/core/utils/formatters.utils'
import type { RideBucketDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { ChangeBadge } from '@/modules/dashboard/progress/change-badge'
import { ChartFrame, ChartFrameSkeleton } from '@/modules/dashboard/progress/chart-frame'
import { StepButtons } from '@/modules/dashboard/progress/progress-hero'
import {
    bucketLabel,
    bucketRangeLabel,
    weeksAtGoal,
} from '@/modules/dashboard/progress/progress-utils'
import { RangeTabs } from '@/modules/dashboard/progress/range-tabs'
import { GOAL_COLOR } from '@/modules/dashboard/progress/series-styles'
import { formatValue } from '@/modules/dashboard/progress/volume-trend-utils'
import {
    averageSpeed,
    rideGoalKm,
    roundToShownKm,
} from '@/modules/dashboard/triathlon/bike-hero-utils'

type Props = {
    buckets: RideBucketDTO[]
    // Undefined while the goals load: no goal line and no set goal link yet.
    goals: WeeklyGoals | undefined
}

type StatProps = {
    id: string
    label: string
    value: string | null
}

const SelectableBarChart = dynamic(
    () =>
        import('@/modules/dashboard/progress/selectable-bar-chart').then(
            (module) => module.SelectableBarChart
        ),
    { ssr: false, loading: () => <Skeleton className="h-full w-full" /> }
)

const LABEL = 'Bike distance'
const SECTION = 'space-y-5 rounded-[var(--radius-surface)] shadow-soft bg-card p-4 md:p-6'
const STATS = 'grid grid-cols-2 gap-x-4 gap-y-3 border-t border-hairline pt-4 sm:grid-cols-3'

const formatGoal = (goalKm: number) => `${formatKmNumber(goalKm * 1000)} km`

export function BikeHero({ buckets, goals }: Props) {
    const [picked, setPicked] = useState<number | null>(null)

    const last = buckets.length - 1
    const index = Math.min(picked ?? last, last)
    const bucket = buckets[index]
    const previous = buckets.slice(Math.max(index - 1, 0), index)[0]
    if (bucket === undefined) return null

    if (buckets.every(({ rides }) => rides === 0))
        return (
            <section data-testid="bike-hero" aria-label={LABEL} className={SECTION}>
                <Range />
                <p data-testid="bike-empty" className="text-sm text-muted-foreground">
                    Upload a ride to see your training.
                </p>
            </section>
        )

    const distancesKm = buckets.map(({ distanceM }) => distanceM / 1000)
    const goalKm = rideGoalKm(goals)
    const currentKm = bucket.distanceM / 1000
    const delta = previous === undefined ? null : currentKm - previous.distanceM / 1000
    const atGoal = weeksAtGoal(distancesKm.map(roundToShownKm), goalKm, last)
    const eyebrow = index === last ? 'This week' : bucketRangeLabel(bucket.start, 'week')

    return (
        <section data-testid="bike-hero" aria-label={LABEL} className={SECTION}>
            <Range />

            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                    <p className="eyebrow text-muted-foreground">{eyebrow}</p>
                    <p className="flex flex-wrap items-baseline gap-x-2">
                        <span
                            data-testid="bike-hero-value"
                            className="display text-5xl tabular-nums md:text-6xl"
                        >
                            {formatValue('distance', currentKm)}
                        </span>
                        {goalKm === null ? null : (
                            <span
                                data-testid="bike-hero-goal"
                                className="text-sm text-muted-foreground tabular-nums"
                            >
                                of {formatGoal(goalKm)}
                            </span>
                        )}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <ChangeBadge
                            delta={delta}
                            format={(absolute) => formatValue('distance', absolute)}
                            testId="bike-hero-delta"
                        />
                        <span>vs previous week</span>
                    </p>
                </div>
                <StepButtons
                    period="week"
                    canGoBack={index > 0}
                    canGoForward={index < last}
                    onBack={() => setPicked(index - 1)}
                    onForward={() => setPicked(index + 1)}
                />
            </div>

            <div className="space-y-2">
                {goals === undefined ? null : goalKm === null ? (
                    <p className="text-xs text-muted-foreground">
                        <Link
                            data-testid="bike-set-goal-link"
                            href="/goals"
                            className="underline underline-offset-4 hover:text-foreground"
                        >
                            Set a weekly goal
                        </Link>
                    </p>
                ) : (
                    <p
                        data-testid="bike-goal-label"
                        className="flex items-center gap-2 text-xs text-muted-foreground"
                    >
                        <svg width="18" height="4" aria-hidden="true">
                            <line
                                x1="0"
                                y1="2"
                                x2="18"
                                y2="2"
                                stroke={GOAL_COLOR}
                                strokeWidth="2"
                                strokeDasharray="6 4"
                            />
                        </svg>
                        Goal {formatGoal(goalKm)}
                    </p>
                )}
                <ChartFrame
                    testId="bike-hero-figure"
                    label={`${LABEL} per week, ${eyebrow.toLowerCase()}: ${formatValue('distance', currentKm)}.`}
                >
                    <SelectableBarChart
                        data={buckets.map((item, position) => ({
                            label: bucketLabel(item.start, 'week'),
                            value: distancesKm[position] ?? 0,
                            isSelected: position === index,
                        }))}
                        onSelect={setPicked}
                        formatAxis={String}
                        goal={goalKm}
                    />
                </ChartFrame>
                {atGoal === null ? null : (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <p data-testid="bike-weeks-at-goal" className="text-sm font-medium">
                            {atGoal.met} of {atGoal.total} weeks at goal
                        </p>
                        <p
                            data-testid="bike-goal-footnote"
                            className="text-xs text-muted-foreground"
                        >
                            Against your current weekly goal
                        </p>
                    </div>
                )}
            </div>

            <dl className={STATS}>
                <Stat id="time" label="Time" value={formatDuration(bucket.movingTimeS) ?? '0m'} />
                <Stat id="count" label="Rides" value={String(bucket.rides)} />
                <Stat id="speed" label="Avg speed" value={averageSpeed(bucket) ?? '-'} />
            </dl>
        </section>
    )
}

export function BikeHeroLoading() {
    return (
        <section data-testid="bike-hero-loading" aria-label={LABEL} aria-busy className={SECTION}>
            <Range />
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-12 w-40 md:h-14" />
                    <Skeleton className="h-4 w-32" />
                </div>
                <StepButtons period="week" canGoBack={false} canGoForward={false} />
            </div>
            <ChartFrameSkeleton />
            <dl className={STATS}>
                <Stat id="time" label="Time" value={null} />
                <Stat id="count" label="Rides" value={null} />
                <Stat id="speed" label="Avg speed" value={null} />
            </dl>
        </section>
    )
}

function Range() {
    return (
        <div className="flex flex-col sm:flex-row sm:justify-end">
            <RangeTabs testId="bike-hero-range" label={LABEL} />
        </div>
    )
}

function Stat({ id, label, value }: StatProps) {
    return (
        <div className="space-y-0.5">
            <dt className="eyebrow text-muted-foreground">{label}</dt>
            {value === null ? (
                <dd>
                    <Skeleton className="mt-1 h-6 w-16" />
                </dd>
            ) : (
                <dd data-testid={`bike-stat-${id}`} className="text-lg font-medium tabular-nums">
                    {value}
                </dd>
            )}
        </div>
    )
}
