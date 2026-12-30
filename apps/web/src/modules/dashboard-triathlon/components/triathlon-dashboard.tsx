'use client'

import { useRef } from 'react'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import type { TriathlonView } from '@/modules/dashboard/constants/dashboard.constants'
import { BikeTab, BikeTabLoading } from '@/modules/dashboard-triathlon/components/bike-tab'
import {
    OverviewTab,
    OverviewTabLoading,
} from '@/modules/dashboard-triathlon/components/overview-tab'
import { RangeTabs } from '@/modules/dashboard-progress/components/shared/range-tabs'
import { RunTab, RunTabLoading } from '@/modules/dashboard-triathlon/components/run-tab'
import { TriathlonTabs } from '@/modules/dashboard-triathlon/components/triathlon-tabs'
import { useTriathlonView } from '@/modules/dashboard-triathlon/hooks/use-triathlon-view'

type Props = {
    range: ProgressRange
    today: string
}

type TabProps = Props & {
    view: TriathlonView
    onOpenRun: () => void
}

type LoadingProps = {
    view: TriathlonView
}

type ToolbarProps = {
    view: TriathlonView
    onChange?: (view: TriathlonView) => void
}

const LAYOUT = 'space-y-4'

const RANGE_LABELS: Record<Exclude<TriathlonView, 'overview'>, string> = {
    run: 'Running progress',
    bike: 'Cycling progress',
}

function TriathlonToolbar({ view, onChange }: ToolbarProps) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <TriathlonTabs value={view} onChange={onChange} />
            {view === 'overview' ? null : (
                <RangeTabs testId="triathlon-range" label={RANGE_LABELS[view]} />
            )}
        </div>
    )
}

// Only the open tab is mounted, so each tab creates only its own queries.
function TabContent({ view, range, today, onOpenRun }: TabProps) {
    if (view === 'run') return <RunTab range={range} today={today} />
    if (view === 'bike') return <BikeTab range={range} today={today} />
    return <OverviewTab range={range} today={today} onOpenRun={onOpenRun} />
}

function TabLoading({ view }: LoadingProps) {
    if (view === 'run') return <RunTabLoading />
    if (view === 'bike') return <BikeTabLoading />
    return <OverviewTabLoading />
}

export function TriathlonDashboard({ range, today }: Props) {
    const { view, setView } = useTriathlonView()
    const contentRef = useRef<HTMLDivElement>(null)

    const openRun = () => {
        void setView('run', { scroll: true })
        contentRef.current?.focus({ preventScroll: true })
    }

    return (
        <div data-testid="triathlon-dashboard" className={LAYOUT}>
            <TriathlonToolbar view={view} onChange={(next) => void setView(next)} />
            <div ref={contentRef} tabIndex={-1} data-testid="triathlon-content">
                <TabContent view={view} range={range} today={today} onOpenRun={openRun} />
            </div>
        </div>
    )
}

export function TriathlonDashboardLoading({ view }: LoadingProps) {
    return (
        <div data-testid="triathlon-dashboard-loading" aria-busy className={LAYOUT}>
            <TriathlonToolbar view={view} />
            <TabLoading view={view} />
        </div>
    )
}
