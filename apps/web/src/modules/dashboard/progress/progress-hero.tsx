'use client'

import dynamic from 'next/dynamic'
import { useRef, useState } from 'react'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import type { RunProgressDTO, VolumeTotalsDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ChartFrame, ChartFrameSkeleton } from '@/modules/dashboard/progress/chart-frame'
import { FourWeeksSummary } from '@/modules/dashboard/progress/four-weeks-summary'
import { bucketLabel } from '@/modules/dashboard/progress/progress-utils'
import { RangeTabs } from '@/modules/dashboard/progress/range-tabs'
import { AVERAGE_COLOR } from '@/modules/dashboard/progress/series-styles'
import {
    METRICS,
    asMetric,
    currentWeekText,
    formatAxis,
    formatValue,
    fourWeeksSummary,
    metricLabel,
    valueOf,
    weekTitle,
    type Metric,
} from '@/modules/dashboard/progress/volume-trend-utils'
import { WeekSummary } from '@/modules/dashboard/progress/week-summary'

type Props = {
    data: RunProgressDTO
}

type MetricTabsProps = {
    value: Metric
    onChange?: (metric: Metric) => void
}

type StepButtonsProps = {
    period: string
    forwardLabel?: string
    canGoBack: boolean
    canGoForward: boolean
    onBack?: () => void
    onForward?: () => void
}

type LegendProps = {
    hasAverage: boolean
}

type StatProps = {
    id: string
    label: string
    // Null while the data loads.
    value: string | null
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
const STATS = 'grid grid-cols-2 gap-x-4 gap-y-3 border-t border-hairline pt-4 sm:grid-cols-4'
const STEP_BUTTON =
    'flex size-11 items-center justify-center rounded-full border border-ink/15 transition-colors enabled:hover:bg-muted disabled:opacity-40'

const averagePace = ({ distanceKm, movingTimeS }: VolumeTotalsDTO) =>
    (distanceKm > 0 ? formatPaceSeconds(movingTimeS / distanceKm) : null) ?? '-'

export function ProgressHero({ data }: Props) {
    const { buckets, volume } = data
    const [metric, setMetric] = useState<Metric>('distance')
    const [pickedWeek, setPickedWeek] = useState<string | null>(null)
    const summaryRef = useRef<HTMLDivElement>(null)

    const last = buckets.length - 1
    const pickedIndex = buckets.findIndex(({ start }) => start === pickedWeek)
    const picked = buckets[pickedIndex]
    const currentWeek = buckets[last]
    if (currentWeek === undefined) return null

    const { recent } = volume
    const totals = picked ?? recent
    const isShown = (start: string) =>
        picked === undefined ? start >= recent.from && start <= recent.to : start === picked.start
    const pickAt = (index: number) => setPickedWeek(buckets[index]?.start ?? null)
    const showFourWeeks = () => {
        setPickedWeek(null)
        summaryRef.current?.focus()
    }

    return (
        <section data-testid="progress-hero" aria-label="Training progress" className={SECTION}>
            <Toolbar value={metric} onChange={setMetric} />

            <div className="flex items-start justify-between gap-3">
                <div
                    ref={summaryRef}
                    tabIndex={-1}
                    data-testid="hero-summary"
                    className="min-w-0 space-y-1"
                >
                    {picked === undefined ? (
                        <FourWeeksSummary volume={volume} metric={metric} />
                    ) : (
                        <WeekSummary
                            week={picked}
                            previous={buckets[pickedIndex - 1]}
                            metric={metric}
                            isCurrent={pickedIndex === last}
                        />
                    )}
                </div>
                <StepButtons
                    period="week"
                    forwardLabel={pickedIndex === last ? 'Last 4 weeks' : undefined}
                    canGoBack={pickedIndex !== 0}
                    canGoForward={picked !== undefined}
                    onBack={() => pickAt(picked === undefined ? last : pickedIndex - 1)}
                    onForward={() => pickAt(pickedIndex + 1)}
                />
            </div>

            <div className="space-y-2">
                <ChartFrame
                    testId="hero-figure"
                    label={
                        picked === undefined
                            ? fourWeeksSummary(volume, metric)
                            : `${metricLabel(metric)} per week, ${weekTitle(picked.start, pickedIndex === last).toLowerCase()}: ${formatValue(metric, valueOf(picked, metric))}.`
                    }
                >
                    <SelectableBarChart
                        data={buckets.map((week, index) => ({
                            label: bucketLabel(week.start, 'week'),
                            value: valueOf(week, metric),
                            isSelected: isShown(week.start),
                            isPartial: index === last,
                            average:
                                week.fourWeekAverage === null
                                    ? null
                                    : valueOf(week.fourWeekAverage, metric),
                        }))}
                        onSelect={pickAt}
                        formatAxis={(value) => formatAxis(metric, value)}
                    />
                </ChartFrame>
                <Legend hasAverage={buckets.some((week) => week.fourWeekAverage !== null)} />
            </div>

            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p data-testid="hero-current-week" className="text-sm tabular-nums">
                    {currentWeekText(currentWeek, metric)}
                </p>
                {picked === undefined ? null : (
                    <Button
                        variant="outline"
                        data-testid="hero-four-weeks"
                        onClick={showFourWeeks}
                        className="h-11 md:h-11"
                    >
                        Last 4 weeks
                    </Button>
                )}
            </div>

            <dl className={STATS}>
                <Stat
                    id="distance"
                    label="Distance"
                    value={formatValue('distance', totals.distanceKm)}
                />
                <Stat id="time" label="Time" value={formatValue('time', totals.movingTimeS)} />
                <Stat id="runs" label="Runs" value={formatValue('runs', totals.runs)} />
                <Stat id="pace" label="Avg pace" value={averagePace(totals)} />
            </dl>
        </section>
    )
}

function Legend({ hasAverage }: LegendProps) {
    return (
        <ul
            data-testid="hero-legend"
            className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
        >
            {hasAverage ? (
                <li className="flex items-center gap-2">
                    <svg width="18" height="4" aria-hidden="true">
                        <line
                            x1="0"
                            y1="2"
                            x2="18"
                            y2="2"
                            stroke={AVERAGE_COLOR}
                            strokeWidth="2.5"
                        />
                    </svg>
                    4-week average
                </li>
            ) : null}
            <li className="flex items-center gap-2">
                <span
                    className="size-3 rounded-[3px] border border-dashed border-ink"
                    aria-hidden="true"
                />
                This week so far
            </li>
        </ul>
    )
}

function Toolbar({ value, onChange }: MetricTabsProps) {
    return (
        <div className={TOOLBAR}>
            <MetricTabs value={value} onChange={onChange} />
            <RangeTabs testId="progress-hero-range" label="Training progress" />
        </div>
    )
}

function MetricTabs({ value, onChange }: MetricTabsProps) {
    return (
        <Tabs
            value={value}
            onValueChange={(next) => {
                const metric = asMetric(next)
                if (metric !== undefined) onChange?.(metric)
            }}
            className="sm:flex-1"
        >
            <TabsList aria-label="Chart metric" className="grid h-auto w-full grid-cols-3">
                {METRICS.map((item) => (
                    <TabsTrigger
                        key={item.value}
                        value={item.value}
                        data-testid={`hero-metric-${item.value}`}
                        className="h-11 sm:h-9"
                    >
                        {item.label}
                    </TabsTrigger>
                ))}
            </TabsList>
        </Tabs>
    )
}

export function StepButtons({
    period,
    forwardLabel = `Next ${period}`,
    canGoBack,
    canGoForward,
    onBack,
    onForward,
}: StepButtonsProps) {
    return (
        <div className="flex shrink-0 gap-1">
            <button
                type="button"
                data-testid="hero-previous"
                aria-label={`Previous ${period}`}
                disabled={!canGoBack}
                onClick={onBack}
                className={STEP_BUTTON}
            >
                <IconChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
                type="button"
                data-testid="hero-next"
                aria-label={forwardLabel}
                disabled={!canGoForward}
                onClick={onForward}
                className={STEP_BUTTON}
            >
                <IconChevronRight className="size-5" aria-hidden="true" />
            </button>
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
                <dd data-testid={`hero-stat-${id}`} className="text-lg font-medium tabular-nums">
                    {value}
                </dd>
            )}
        </div>
    )
}

export function ProgressHeroLoading() {
    return (
        <section
            data-testid="progress-hero-loading"
            aria-label="Training progress"
            aria-busy
            className={SECTION}
        >
            <Toolbar value="distance" />
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-12 w-40 md:h-14" />
                    <Skeleton className="h-4 w-48 max-w-full" />
                    <Skeleton className="h-4 w-56 max-w-full" />
                </div>
                <StepButtons period="week" canGoBack={false} canGoForward={false} />
            </div>
            <ChartFrameSkeleton />
            <div className="flex min-h-11 items-center">
                <Skeleton className="h-5 w-44" />
            </div>
            <dl className={STATS}>
                <Stat id="distance" label="Distance" value={null} />
                <Stat id="time" label="Time" value={null} />
                <Stat id="runs" label="Runs" value={null} />
                <Stat id="pace" label="Avg pace" value={null} />
            </dl>
        </section>
    )
}
