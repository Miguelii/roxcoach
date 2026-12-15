/* oxlint-disable import/max-dependencies -- the running dashboard composes all its cards in one view */
'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useState } from 'react'
import type { ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BucketChartCard } from '@/modules/dashboard/progress/bucket-chart-card'
import { ChartCard } from '@/modules/dashboard/progress/chart-card'
import { ChartFrame, ChartFrameSkeleton } from '@/modules/dashboard/progress/chart-frame'
import {
    bucketLabel,
    bucketRangeLabel,
    defaultZone,
    paceSummary,
    ZONE_TREND_WINDOW,
    zoneSeries,
    zonesWithData,
    zoneSummary,
} from '@/modules/dashboard/progress/progress-utils'
import { GoalPaceCard } from '@/modules/dashboard/progress/goal-pace-card'
import { RaceBanner } from '@/modules/dashboard/progress/race-banner'
import { RaceReadinessCard } from '@/modules/dashboard/progress/race-readiness-card'
import { RangeTabs } from '@/modules/dashboard/progress/range-tabs'
import { ProgressHero, ProgressHeroLoading } from '@/modules/dashboard/progress/progress-hero'
import { RecentActivities } from '@/modules/dashboard/progress/recent-activities'
import { WeekDots, WeekDotsLoading } from '@/modules/dashboard/progress/week-dots'
import { HEART_RATE_COLOR } from '@/modules/dashboard/progress/series-styles'
import { ZoneMarker } from '@/modules/dashboard/progress/series-marker'

type Props = {
    data: RunProgressDTO
}

type ViewProps = Props & {
    items: CalendarItem[]
    today: string
    variant?: RunLayout
}

type LoadingProps = {
    variant?: RunLayout
}

// `mode` is the Running mode with its race banner; `tab` is the triathlon Run tab, whose next
// event is shown in Overview, so it has no banner.
type RunLayout = 'mode' | 'tab'

type ZonePick = ZoneNumber | 'all'

const ChartSkeleton = () => <Skeleton className="h-full w-full" />

const PaceChart = dynamic(
    () => import('@/modules/dashboard/progress/pace-chart').then((module) => module.PaceChart),
    { ssr: false, loading: ChartSkeleton }
)
const ZonePaceChart = dynamic(
    () =>
        import('@/modules/dashboard/progress/zone-pace-chart').then(
            (module) => module.ZonePaceChart
        ),
    { ssr: false, loading: ChartSkeleton }
)

function ZoneEmpty({ testId, children }: { testId: string; children: React.ReactNode }) {
    return (
        <p data-testid={testId} className="text-sm text-muted-foreground">
            {children}
        </p>
    )
}

const PACE_TITLE = 'Pace trend'
const ZONE_TITLE = 'Pace by heart rate zone'
const ZONE_TAKEAWAY = 'Average pace inside each zone, so you see if the same effort gets faster.'
const ALL_ZONES_TAKEAWAY = 'The trend of every zone. Pick one to see its weekly points.'

function ZoneCard({ data }: Props) {
    const { buckets, granularity, zoneBounds, hasZoneData } = data
    const [picked, setPicked] = useState<ZonePick | null>(null)

    const withData = zonesWithData(buckets)
    const pick: ZonePick | null =
        picked === 'all' || (picked !== null && withData.includes(picked))
            ? picked
            : defaultZone(buckets)
    const series = pick === null ? [] : zoneSeries(buckets, pick === 'all' ? withData : [pick])
    const showChart = zoneBounds !== null && hasZoneData && series.length > 0
    const summaries = series.map(({ zone, points }) => zoneSummary(points, zone))
    let takeaway = ZONE_TAKEAWAY
    if (showChart) takeaway = pick === 'all' ? ALL_ZONES_TAKEAWAY : (summaries[0] ?? ZONE_TAKEAWAY)
    const footnote =
        pick === 'all'
            ? `Faster is up. Each line smooths the last ${ZONE_TREND_WINDOW} points of its zone. A point needs 5 minutes in the zone.`
            : `Faster is up. Markers are each ${granularity}'s average and the line smooths the last ${ZONE_TREND_WINDOW}. A point needs 5 minutes in the zone.`

    const picker =
        showChart && pick !== null ? (
            <Tabs
                value={pick}
                onValueChange={(value) => {
                    const next = value === 'all' ? 'all' : withData.find((zone) => zone === value)
                    if (next !== undefined) setPicked(next)
                }}
                className="w-full sm:w-auto"
            >
                <TabsList
                    aria-label="Heart rate zone"
                    className="grid h-auto w-full auto-cols-fr grid-flow-col sm:w-fit"
                >
                    {withData.map((value) => {
                        return (
                            <TabsTrigger
                                key={value}
                                value={value}
                                data-testid={`zone-tab-${value}`}
                                className="h-11 sm:h-8 sm:px-3"
                            >
                                <svg
                                    width="12"
                                    height="12"
                                    viewBox="-6 -6 12 12"
                                    aria-hidden="true"
                                >
                                    <ZoneMarker zone={value} />
                                </svg>
                                Z{value}
                            </TabsTrigger>
                        )
                    })}
                    {withData.length > 1 ? (
                        <TabsTrigger
                            value="all"
                            data-testid="zone-tab-all"
                            className="h-11 sm:h-8 sm:px-3"
                        >
                            All
                        </TabsTrigger>
                    ) : null}
                </TabsList>
            </Tabs>
        ) : undefined

    let body: React.ReactNode
    if (zoneBounds === null)
        body = (
            <ZoneEmpty testId="zone-chart-empty-settings">
                Add your max and resting heart rate in{' '}
                <Link href="/settings" className="underline">
                    Settings
                </Link>{' '}
                to see zones.
            </ZoneEmpty>
        )
    else if (showChart)
        body = (
            <ChartFrame testId="zone-chart-figure" label={summaries.join(' ')}>
                <ZonePaceChart series={series} granularity={granularity} />
            </ChartFrame>
        )
    else
        body = (
            <ZoneEmpty testId="zone-chart-empty-data">
                No zone data yet. Upload a run with heart rate.
            </ZoneEmpty>
        )

    return (
        <ChartCard
            testId="zone-chart"
            title={ZONE_TITLE}
            takeaway={takeaway}
            controls={picker}
            footnote={showChart ? footnote : undefined}
        >
            {body}
        </ChartCard>
    )
}

function PaceCard({ data }: Props) {
    const { buckets, granularity, goal, range } = data

    return (
        <ChartCard
            testId="pace-chart"
            title={PACE_TITLE}
            takeaway={paceSummary(buckets, range)}
            footnote="Faster is up."
        >
            <ChartFrame testId="pace-chart-figure" label={paceSummary(buckets, range)}>
                <PaceChart buckets={buckets} goal={goal} granularity={granularity} />
            </ChartFrame>
        </ChartCard>
    )
}

function HeartRateCard({ data }: Props) {
    const { buckets, granularity } = data
    const rates = buckets.flatMap((bucket) => bucket.avgHrBpm ?? [])
    const first = rates[0]
    const last = rates.at(-1)
    if (first === undefined || last === undefined) return null

    return (
        <BucketChartCard
            testId="heart-rate-chart"
            title="Average heart rate"
            takeaway={
                rates.length < 2
                    ? `${last} bpm.`
                    : `From ${first} bpm to ${last} bpm, weighted by time.`
            }
            ariaLabel={`Average heart rate per ${granularity}, from ${first} bpm to ${last} bpm.`}
            kind="line"
            color={HEART_RATE_COLOR}
            data={buckets.map((bucket) => ({
                label: bucketLabel(bucket.start, granularity),
                range: bucketRangeLabel(bucket.start, granularity),
                value: bucket.avgHrBpm,
            }))}
            format={(value) => `${value} bpm`}
            formatAxis={String}
            valueName="Heart rate"
        />
    )
}

export function RunProgressView({ data, items, today, variant = 'mode' }: ViewProps) {
    if (data.kpis.runs === 0)
        return (
            <div
                data-testid="run-progress-empty-wrap"
                className="grid grid-cols-1 gap-4 lg:grid-cols-2"
            >
                {data.readiness === null ? null : (
                    <>
                        {variant === 'tab' ? null : (
                            <div className="lg:col-span-2">
                                <RaceBanner race={data.readiness.race} />
                            </div>
                        )}
                        <RaceReadinessCard readiness={data.readiness} />
                    </>
                )}
                <div className="flex flex-col gap-3 rounded-[var(--radius-surface)] shadow-soft bg-card p-5 sm:flex-row sm:items-center sm:justify-between lg:col-span-2">
                    <p data-testid="run-progress-empty" className="text-sm text-muted-foreground">
                        Upload a run to see your pace.
                    </p>
                    <RangeTabs testId="run-progress-empty-range" label="Running progress" />
                </div>
            </div>
        )

    if (variant === 'tab')
        return (
            <div data-testid="run-progress" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="lg:col-span-2">
                    <ProgressHero data={data} />
                </div>
                <PaceCard data={data} />
                <ZoneCard data={data} />
                <GoalPaceCard goal={data.goal} deltaSecPerKm={data.kpis.goalDeltaSecPerKm} />
                {data.readiness === null ? null : <RaceReadinessCard readiness={data.readiness} />}
                <WeekDots items={items} today={today} />
                <RecentActivities items={items} categories={['run']} />
                <div className="lg:col-span-2">
                    <HeartRateCard data={data} />
                </div>
            </div>
        )

    return (
        <div data-testid="run-progress" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.readiness === null ? null : (
                <>
                    <div className="lg:col-span-2">
                        <RaceBanner race={data.readiness.race} />
                    </div>
                    <RaceReadinessCard readiness={data.readiness} />
                </>
            )}
            <WeekDots items={items} today={today} />
            <div className="lg:col-span-2">
                <ProgressHero data={data} />
            </div>
            <GoalPaceCard goal={data.goal} deltaSecPerKm={data.kpis.goalDeltaSecPerKm} />
            <RecentActivities items={items} categories={['run']} />
            <PaceCard data={data} />
            <ZoneCard data={data} />
            <div className="lg:col-span-2">
                <HeartRateCard data={data} />
            </div>
        </div>
    )
}

/**
 * The running layout while the series loads: the week, the headline and the pace charts with their
 * titles, in the order of the layout. The race and goal cards wait for the data, since an athlete
 * may have neither.
 */
export function RunProgressLoading({ variant = 'mode' }: LoadingProps) {
    const charts = (
        <>
            <ChartCard testId="pace-chart" title={PACE_TITLE} takeaway={null}>
                <ChartFrameSkeleton />
            </ChartCard>
            <ChartCard testId="zone-chart" title={ZONE_TITLE} takeaway={null}>
                <ChartFrameSkeleton />
            </ChartCard>
        </>
    )

    return (
        <div
            data-testid="run-progress-loading"
            aria-busy
            className="grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
            {variant === 'tab' ? null : <WeekDotsLoading />}
            <div className="lg:col-span-2">
                <ProgressHeroLoading />
            </div>
            {charts}
            {variant === 'tab' ? <WeekDotsLoading /> : null}
        </div>
    )
}
