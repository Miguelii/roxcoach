'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import type { TriathlonView } from '@/modules/dashboard/constants'
import { BikeTab, BikeTabLoading } from '@/modules/dashboard/triathlon/bike-tab'
import { OverviewTab, OverviewTabLoading } from '@/modules/dashboard/triathlon/overview-tab'
import { RunTab, RunTabLoading } from '@/modules/dashboard/triathlon/run-tab'
import { TriathlonTabs } from '@/modules/dashboard/triathlon/triathlon-tabs'
import { useTriathlonView } from '@/modules/dashboard/triathlon/use-triathlon-view'

type Props = {
    range: ProgressRange
    today: string
}

type TabProps = Props & {
    view: TriathlonView
}

type LoadingProps = {
    view: TriathlonView
}

const LAYOUT = 'space-y-4'

// Only the open tab is mounted, so each tab creates only its own queries.
function TabContent({ view, range, today }: TabProps) {
    if (view === 'run') return <RunTab range={range} today={today} />
    if (view === 'bike') return <BikeTab range={range} today={today} />
    return <OverviewTab range={range} today={today} />
}

function TabLoading({ view }: LoadingProps) {
    if (view === 'run') return <RunTabLoading />
    if (view === 'bike') return <BikeTabLoading />
    return <OverviewTabLoading />
}

export function TriathlonDashboard({ range, today }: Props) {
    const { view, setView } = useTriathlonView()

    return (
        <div data-testid="triathlon-dashboard" className={LAYOUT}>
            <TriathlonTabs value={view} onChange={(next) => void setView(next)} />
            <TabContent view={view} range={range} today={today} />
        </div>
    )
}

export function TriathlonDashboardLoading({ view }: LoadingProps) {
    return (
        <div data-testid="triathlon-dashboard-loading" aria-busy className={LAYOUT}>
            <TriathlonTabs value={view} />
            <TabLoading view={view} />
        </div>
    )
}
