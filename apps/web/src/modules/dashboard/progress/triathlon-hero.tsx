'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useState } from 'react'
import type { WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { formatDuration } from '@roxcoach/bff/core/utils/formatters.utils'
import type { TriathlonBucketDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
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
import {
    asSport,
    averageSpeed,
    formatGoal,
    formatValue,
    goalOf,
    isEmpty,
    shownValue,
    type Sport,
    SPORTS,
    valueOf,
} from '@/modules/dashboard/progress/triathlon-hero-utils'

type Props = {
    buckets: TriathlonBucketDTO[]
    goals: WeeklyGoals | undefined
    // Fixes the sport and hides the sport picker.
    sport?: FixedSport
}

type LoadingProps = {
    sport?: FixedSport
}

type FixedSport = 'ride'

type SportTabsProps = {
    value: Sport
    onChange?: (sport: Sport) => void
}

type ToolbarProps = SportTabsProps & {
    picker: boolean
}

type StatProps = {
    id: string
    label: string
    value: string | null
}

type EmptyProps = {
    sport: Sport
}

const SelectableBarChart = dynamic(
    () =>
        import('@/modules/dashboard/progress/selectable-bar-chart').then(
            (module) => module.SelectableBarChart
        ),
    { ssr: false, loading: () => <Skeleton className="h-full w-full" /> }
)

const SECTION = 'space-y-5 rounded-[var(--radius-surface)] shadow-soft bg-card p-4 md:p-6'
const TOOLBAR = 'flex flex-col gap-3 sm:flex-row sm:items-center'
const STATS = 'grid grid-cols-2 gap-x-4 gap-y-3 border-t border-hairline pt-4'
const LINK = 'underline underline-offset-4 hover:text-foreground'

export function TriathlonHero({ buckets, goals, sport: fixedSport }: Props) {
    const [pickedSport, setSport] = useState<Sport>('run')
    const sport = fixedSport ?? pickedSport
    const picker = fixedSport === undefined
    const [picked, setPicked] = useState<number | null>(null)

    const last = buckets.length - 1
    const index = Math.min(picked ?? last, last)
    const bucket = buckets[index]
    const previous = buckets.slice(Math.max(index - 1, 0), index)[0]
    if (bucket === undefined) return null

    if (isEmpty(buckets, sport))
        return (
            <section data-testid="triathlon-hero" aria-label="Training volume" className={SECTION}>
                <Toolbar value={sport} onChange={setSport} picker={picker} />
                <TriathlonEmpty sport={sport} />
            </section>
        )

    const values = buckets.map((item) => valueOf(item, sport))
    const goal = goalOf(goals, sport)
    const current = valueOf(bucket, sport)
    const delta = previous === undefined ? null : current - valueOf(previous, sport)
    const atGoal = weeksAtGoal(
        values.map((value) => shownValue(sport, value)),
        goal,
        last
    )
    const eyebrow = index === last ? 'This week' : bucketRangeLabel(bucket.start, 'week')

    return (
        <section data-testid="triathlon-hero" aria-label="Training volume" className={SECTION}>
            <Toolbar value={sport} onChange={setSport} picker={picker} />

            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                    <p className="eyebrow text-muted-foreground">{eyebrow}</p>
                    <p className="flex flex-wrap items-baseline gap-x-2">
                        <span
                            data-testid="triathlon-hero-value"
                            className="display text-5xl tabular-nums md:text-6xl"
                        >
                            {formatValue(sport, current)}
                        </span>
                        {goal === null ? null : (
                            <span
                                data-testid="triathlon-hero-goal"
                                className="text-sm text-muted-foreground tabular-nums"
                            >
                                of {formatGoal(sport, goal)}
                            </span>
                        )}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <ChangeBadge
                            delta={delta}
                            format={(absolute) => formatValue(sport, absolute)}
                            testId="triathlon-hero-delta"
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
                {goals === undefined ? null : goal === null ? (
                    <p className="text-xs text-muted-foreground">
                        <Link data-testid="triathlon-set-goal-link" href="/goals" className={LINK}>
                            Set a weekly goal
                        </Link>
                    </p>
                ) : (
                    <p
                        data-testid="triathlon-goal-label"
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
                        Goal {formatGoal(sport, goal)}
                    </p>
                )}
                <ChartFrame
                    testId="triathlon-hero-figure"
                    label={`${SPORTS.find((item) => item.value === sport)?.label ?? ''} per week, ${eyebrow.toLowerCase()}: ${formatValue(sport, current)}.`}
                >
                    <SelectableBarChart
                        data={buckets.map((item, position) => ({
                            label: bucketLabel(item.start, 'week'),
                            value: values[position] ?? 0,
                        }))}
                        selected={index}
                        onSelect={setPicked}
                        formatAxis={String}
                        goal={goal}
                    />
                </ChartFrame>
                {atGoal === null ? null : (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <p data-testid="triathlon-weeks-at-goal" className="text-sm font-medium">
                            {atGoal.met} of {atGoal.total} weeks at goal
                        </p>
                        <p
                            data-testid="triathlon-goal-footnote"
                            className="text-xs text-muted-foreground"
                        >
                            Against your current weekly goal
                        </p>
                    </div>
                )}
            </div>

            {sport === 'strength' ? null : (
                <dl className={cn(STATS, !picker && 'sm:grid-cols-3')}>
                    <Stat
                        id="time"
                        label="Time"
                        value={
                            formatDuration(
                                sport === 'run' ? bucket.runMovingTimeS : bucket.rideMovingTimeS
                            ) ?? '0m'
                        }
                    />
                    <Stat
                        id="count"
                        label={sport === 'run' ? 'Runs' : 'Rides'}
                        value={String(sport === 'run' ? bucket.runs : bucket.rides)}
                    />
                    {picker ? null : (
                        <Stat id="speed" label="Avg speed" value={averageSpeed(bucket) ?? '-'} />
                    )}
                </dl>
            )}
        </section>
    )
}

function TriathlonEmpty({ sport }: EmptyProps) {
    return (
        <p data-testid="triathlon-empty" className="text-sm text-muted-foreground">
            {sport === 'strength' ? (
                <Link data-testid="triathlon-empty-link" href="/integrations" className={LINK}>
                    Sync Lyfta to see your strength sessions
                </Link>
            ) : (
                'Upload a run or a ride to see your training.'
            )}
        </p>
    )
}

function Toolbar({ value, onChange, picker }: ToolbarProps) {
    return (
        <div className={cn(TOOLBAR, !picker && 'sm:justify-end')}>
            {picker ? <SportTabs value={value} onChange={onChange} /> : null}
            <RangeTabs testId="triathlon-hero-range" label="Training volume" />
        </div>
    )
}

function SportTabs({ value, onChange }: SportTabsProps) {
    return (
        <Tabs
            value={value}
            onValueChange={(next) => {
                const sport = asSport(next)
                if (sport !== undefined) onChange?.(sport)
            }}
            className="sm:flex-1"
        >
            <TabsList aria-label="Sport" className="grid h-auto w-full grid-cols-3">
                {SPORTS.map((item) => (
                    <TabsTrigger
                        key={item.value}
                        value={item.value}
                        data-testid={`triathlon-sport-${item.value}`}
                        className="h-11 sm:h-9"
                    >
                        {item.label}
                    </TabsTrigger>
                ))}
            </TabsList>
        </Tabs>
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
                <dd
                    data-testid={`triathlon-stat-${id}`}
                    className="text-lg font-medium tabular-nums"
                >
                    {value}
                </dd>
            )}
        </div>
    )
}

export function TriathlonHeroLoading({ sport }: LoadingProps) {
    return (
        <section aria-label="Training volume" aria-busy className={SECTION}>
            <Toolbar value={sport ?? 'run'} picker={sport === undefined} />
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-12 w-40 md:h-14" />
                    <Skeleton className="h-4 w-32" />
                </div>
                <StepButtons period="week" canGoBack={false} canGoForward={false} />
            </div>
            <ChartFrameSkeleton />
            <dl className={cn(STATS, sport !== undefined && 'sm:grid-cols-3')}>
                <Stat id="time" label="Time" value={null} />
                <Stat id="count" label={sport === 'ride' ? 'Rides' : 'Runs'} value={null} />
                {sport === undefined ? null : <Stat id="speed" label="Avg speed" value={null} />}
            </dl>
        </section>
    )
}
