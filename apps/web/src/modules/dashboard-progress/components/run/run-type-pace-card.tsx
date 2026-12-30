'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import { ChartFrame } from '@/modules/dashboard-progress/components/shared/chart-frame'
import {
    defaultRunTypePace,
    runTypeChangeText,
    runTypePaceSummary,
    tabLabel,
    tabOf,
    type RunTypeTab,
} from '@/modules/dashboard-progress/utils/run-type-pace.utils'

type Props = {
    data: Pick<RunProgressDTO, 'runTypePaces' | 'range' | 'goal' | 'granularity'>
}

export const PACE_TITLE = 'Pace trend'
const PACE_INFO =
    'Faster is up. Types use distance and pace, not heart rate, so a chill run that gets faster than your fast pace counts as a fast run. Terrain, heat and wind can also change your pace.'

const PaceChart = dynamic(
    () =>
        import('@/modules/dashboard-progress/components/run/pace-chart').then(
            (module) => module.PaceChart
        ),
    { ssr: false, loading: () => <Skeleton className="h-full w-full" /> }
)

export function RunTypePaceCard({ data }: Props) {
    const { runTypePaces, range, goal, granularity } = data
    const [pickedTab, setPickedTab] = useState<RunTypeTab | null>(null)
    const shown =
        runTypePaces.find((pace) => tabOf(pace) === pickedTab) ?? defaultRunTypePace(runTypePaces)
    if (shown === undefined) return null

    const summary = runTypePaceSummary(shown, range)
    const tabs = (
        <Tabs
            value={tabOf(shown)}
            onValueChange={(value) => {
                const next = runTypePaces.find((pace) => tabOf(pace) === value)
                if (next !== undefined) setPickedTab(tabOf(next))
            }}
            className="w-full sm:w-auto"
        >
            <TabsList
                aria-label="Run type"
                className="grid h-auto w-full auto-cols-fr grid-flow-col sm:w-fit"
            >
                {runTypePaces.map((pace) => (
                    <TabsTrigger
                        key={tabOf(pace)}
                        value={tabOf(pace)}
                        data-testid={`pace-tab-${tabOf(pace)}`}
                        className="h-11 sm:h-8 sm:px-3"
                    >
                        {tabLabel(tabOf(pace))}
                    </TabsTrigger>
                ))}
            </TabsList>
        </Tabs>
    )

    return (
        <ChartCard
            testId="pace-chart"
            title={PACE_TITLE}
            takeaway={summary}
            controls={tabs}
            info={PACE_INFO}
        >
            <p data-testid="pace-chart-change" className="text-sm tabular-nums">
                {runTypeChangeText(shown)}
            </p>
            <ChartFrame testId="pace-chart-figure" label={summary}>
                <PaceChart points={shown.points} goal={goal} granularity={granularity} />
            </ChartFrame>
        </ChartCard>
    )
}
