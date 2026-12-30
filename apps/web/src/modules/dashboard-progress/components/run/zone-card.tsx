'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useState } from 'react'
import type { ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import { ChartFrame } from '@/modules/dashboard-progress/components/shared/chart-frame'
import {
    defaultZone,
    ZONE_TREND_WINDOW,
    zoneSeries,
    zonesWithData,
} from '@/modules/dashboard-progress/utils/progress.utils'
import { ZoneMarker } from '@/modules/dashboard-progress/components/run/series-marker'
import { ZoneEffortSummary } from '@/modules/dashboard-progress/components/run/zone-effort-summary'
import { effortSentence } from '@/modules/dashboard-progress/utils/zone-effort.utils'

type Props = {
    data: RunProgressDTO
}

type ZoneEmptyProps = {
    testId: string
    children: React.ReactNode
}

type ZonePick = ZoneNumber | 'all'

const ChartSkeleton = () => <Skeleton className="h-full w-full" />

const ZonePaceChart = dynamic(
    () =>
        import('@/modules/dashboard-progress/components/run/zone-pace-chart').then(
            (module) => module.ZonePaceChart
        ),
    { ssr: false, loading: ChartSkeleton }
)

function ZoneEmpty({ testId, children }: ZoneEmptyProps) {
    return (
        <p data-testid={testId} className="text-sm text-muted-foreground">
            {children}
        </p>
    )
}

export const ZONE_TITLE = 'Pace by heart rate zone'
const ZONE_TAKEAWAY = 'Average pace inside each zone, so you see if the same effort gets faster.'
const RUN_START_NOTE =
    'The start of a run counts too, while your heart rate is still rising, so a low zone can look faster than it is.'
const PACE_CONDITIONS = 'Terrain, heat and wind can also change your pace.'

export function ZoneCard({ data }: Props) {
    const { buckets, granularity, zoneBounds, hasZoneData, zoneComparison, volume } = data
    const [picked, setPicked] = useState<ZonePick | null>(null)

    const withData = zonesWithData(buckets)
    const isPickOffered =
        picked === 'all' ? withData.length > 1 : picked !== null && withData.includes(picked)
    const pick = isPickOffered ? picked : defaultZone(buckets)
    const series = pick === null ? [] : zoneSeries(buckets, pick === 'all' ? withData : [pick])
    const hasZones = zoneBounds !== null && zoneComparison !== null
    const showChart = hasZones && hasZoneData && series.length > 0
    const efforts = series.flatMap(
        ({ zone }) => zoneComparison?.zones.find((effort) => effort.zone === zone) ?? []
    )
    const chartNote =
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
    if (!hasZones)
        body = (
            <ZoneEmpty testId="zone-chart-empty-settings">
                Add your max and resting heart rate in{' '}
                <Link href="/settings" className="underline">
                    Settings
                </Link>{' '}
                to compare your pace at the same effort.
            </ZoneEmpty>
        )
    else if (showChart)
        body = (
            <>
                <ZoneEffortSummary
                    comparison={zoneComparison}
                    volume={volume}
                    zoneBounds={zoneBounds}
                    efforts={efforts}
                />
                <ChartFrame
                    testId="zone-chart-figure"
                    label={efforts
                        .map((effort) => effortSentence(zoneComparison, effort))
                        .join(' ')}
                >
                    <ZonePaceChart series={series} granularity={granularity} />
                </ChartFrame>
            </>
        )
    else
        body = (
            <ZoneEmpty testId="zone-chart-empty-data">
                No zone data yet. Upload a run with heart rate to compare your pace at the same
                effort.
            </ZoneEmpty>
        )

    return (
        <ChartCard
            testId="zone-chart"
            title={ZONE_TITLE}
            takeaway={showChart ? undefined : ZONE_TAKEAWAY}
            controls={picker}
            info={
                showChart
                    ? `${chartNote} ${RUN_START_NOTE} ${PACE_CONDITIONS} Zones use your current max (${zoneComparison.maxHr}) and resting (${zoneComparison.restingHr}) heart rate.`
                    : undefined
            }
        >
            {body}
        </ChartCard>
    )
}
