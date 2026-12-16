'use client'

import dynamic from 'next/dynamic'
import { useRef, useState } from 'react'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import type { EnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'
import { formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import type {
    SportProgressDTO,
    VolumeTotalsDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ChartFrame, ChartFrameSkeleton } from '@/modules/dashboard/progress/chart-frame'
import { FourWeeksSummary } from '@/modules/dashboard/progress/four-weeks-summary'
import { averageSpeed } from '@/modules/dashboard/progress/progress-utils'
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
    volumeBars,
    weekTitle,
    type Metric,
} from '@/modules/dashboard/progress/volume-trend-utils'
import { WeekSummary } from '@/modules/dashboard/progress/week-summary'

type Props = {
    data: Pick<SportProgressDTO, 'buckets' | 'volume'>
    sport: EnduranceSport
}

type LoadingProps = {
    sport: EnduranceSport
}

type MetricTabsProps = {
    value: Metric
    sport: EnduranceSport
    onChange?: (metric: Metric) => void
}

type StepButtonsProps = {
    period: string
    backLabel?: string
    forwardLabel?: string
    canGoBack: boolean
    canGoForward: boolean
    onBack?: () => void
    onForward?: () => void
}

type LegendProps = {
    hasAverage: boolean
}

type StatsProps = {
    sport: EnduranceSport
    // Null while the data loads.
    totals: (VolumeTotalsDTO & { avgHrBpm: number | null }) | null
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

const SECTION = 'space-y-5 rounded-[var(--radius-surface)] shadow-soft bg-card p-4 md:p-6'
const TOOLBAR = 'flex flex-col gap-3 sm:flex-row sm:items-center'
const STATS = 'grid grid-cols-2 gap-x-4 gap-y-3 border-t border-hairline pt-4 sm:grid-cols-5'
const STEP_BUTTON =
    'flex size-11 items-center justify-center rounded-full border border-ink/15 transition-colors enabled:hover:bg-muted disabled:opacity-40'

const averagePace = ({ distanceKm, movingTimeS }: VolumeTotalsDTO) =>
    distanceKm > 0 ? formatPaceSeconds(movingTimeS / distanceKm) : null

const heartRateOf = ({ avgHrBpm }: { avgHrBpm: number | null }) =>
    avgHrBpm === null ? '-' : `${avgHrBpm} bpm`

const RATE_STATS = {
    run: { id: 'pace', label: 'Avg pace', averageOf: averagePace },
    ride: { id: 'speed', label: 'Avg speed', averageOf: averageSpeed },
}

export function ProgressHero({ data, sport }: Props) {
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
    const shown = picked === undefined ? recent : { from: picked.start, to: picked.start }
    const pickAt = (index: number) => setPickedWeek(buckets[index]?.start ?? null)
    const showFourWeeks = () => {
        setPickedWeek(null)
        summaryRef.current?.focus()
    }

    return (
        <section data-testid="progress-hero" aria-label="Training progress" className={SECTION}>
            <Toolbar value={metric} sport={sport} onChange={setMetric} />

            <div className="flex items-start justify-between gap-3">
                <div
                    ref={summaryRef}
                    tabIndex={-1}
                    data-testid="hero-summary"
                    className="min-w-0 space-y-1"
                >
                    {picked === undefined ? (
                        <FourWeeksSummary volume={volume} metric={metric} sport={sport} />
                    ) : (
                        <WeekSummary
                            week={picked}
                            previous={buckets[pickedIndex - 1]}
                            metric={metric}
                            sport={sport}
                            isCurrent={pickedIndex === last}
                        />
                    )}
                </div>
                <StepButtons
                    period="week"
                    backLabel={picked === undefined ? 'This week so far' : undefined}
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
                            ? fourWeeksSummary(volume, metric, sport)
                            : `${metricLabel(metric, sport)} per week, ${weekTitle(picked.start, pickedIndex === last).toLowerCase()}: ${formatValue(metric, valueOf(picked, metric))}.`
                    }
                >
                    <SelectableBarChart
                        data={volumeBars(buckets, metric, shown)}
                        onSelect={pickAt}
                        formatAxis={(value) => formatAxis(metric, value)}
                    />
                </ChartFrame>
                <Legend hasAverage={buckets.some((week) => week.fourWeekAverage !== null)} />
            </div>

            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p data-testid="hero-current-week" className="text-sm tabular-nums">
                    {currentWeekText(currentWeek, metric, sport)}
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

            <Stats sport={sport} totals={totals} />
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

function Toolbar({ value, sport, onChange }: MetricTabsProps) {
    return (
        <div className={TOOLBAR}>
            <MetricTabs value={value} sport={sport} onChange={onChange} />
            <RangeTabs testId="progress-hero-range" label="Training progress" />
        </div>
    )
}

function MetricTabs({ value, sport, onChange }: MetricTabsProps) {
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
                {METRICS.map((metric) => (
                    <TabsTrigger
                        key={metric}
                        value={metric}
                        data-testid={`hero-metric-${metric}`}
                        className="h-11 sm:h-9"
                    >
                        {metricLabel(metric, sport)}
                    </TabsTrigger>
                ))}
            </TabsList>
        </Tabs>
    )
}

export function StepButtons({
    period,
    backLabel = `Previous ${period}`,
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
                aria-label={backLabel}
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

function Stats({ sport, totals }: StatsProps) {
    const rate = RATE_STATS[sport]
    const valueOfMetric = (metric: Metric) =>
        totals === null ? null : formatValue(metric, valueOf(totals, metric))

    return (
        <dl data-testid="hero-stats" className={STATS}>
            {METRICS.map((metric) => (
                <Stat
                    key={metric}
                    id={metric}
                    label={metricLabel(metric, sport)}
                    value={valueOfMetric(metric)}
                />
            ))}
            <Stat
                id={rate.id}
                label={rate.label}
                value={totals === null ? null : (rate.averageOf(totals) ?? '-')}
            />
            <Stat
                id="heart-rate"
                label="Avg HR"
                value={totals === null ? null : heartRateOf(totals)}
            />
        </dl>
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

export function ProgressHeroLoading({ sport }: LoadingProps) {
    return (
        <section
            data-testid="progress-hero-loading"
            aria-label="Training progress"
            aria-busy
            className={SECTION}
        >
            <Toolbar value="distance" sport={sport} />
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-12 w-40 md:h-14" />
                    <Skeleton className="h-4 w-48 max-w-full" />
                    <Skeleton className="h-4 w-56 max-w-full" />
                </div>
                <StepButtons period="week" canGoBack={false} canGoForward={false} />
            </div>
            <div className="space-y-2">
                <ChartFrameSkeleton />
                <Skeleton className="h-4 w-52 max-w-full" />
            </div>
            <div className="flex min-h-11 items-center">
                <Skeleton className="h-5 w-44" />
            </div>
            <Stats sport={sport} totals={null} />
        </section>
    )
}
