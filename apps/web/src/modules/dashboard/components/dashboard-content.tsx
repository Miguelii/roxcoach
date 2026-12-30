'use client'

import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import type { DashboardMode } from '@roxcoach/bff/core/constants/athlete.constants'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'
import { ActivityActions } from '@/components/activity-actions'
import { Skeleton } from '@/components/ui/skeleton'
import {
    LOADING_DASHBOARD_MODE,
    type TriathlonView,
} from '@/modules/dashboard/constants/dashboard.constants'
import { StrengthProgress } from '@/modules/dashboard-progress/components/strength/strength-progress'
import { StrengthProgressLoading } from '@/modules/dashboard-progress/components/strength/strength-progress-view'
import {
    TriathlonDashboard,
    TriathlonDashboardLoading,
} from '@/modules/dashboard-triathlon/components/triathlon-dashboard'
import { useDashboardMode } from '@/modules/dashboard/hooks/use-dashboard-mode'
import { useProgressRange } from '@/modules/dashboard/hooks/use-progress-range'
import { greetingFor, hourIn } from '@/modules/dashboard/utils/dashboard.utils'
import { WeekStrip } from '@/modules/dashboard/components/week-strip'
import { WeekStripLoading } from '@/modules/dashboard/components/week-strip-view'
import { WeeklyGoalsCard } from '@/modules/dashboard/components/weekly-goals-card'
import { WeeklyGoalsCardLoading } from '@/modules/dashboard/components/weekly-goals-card-view'
import { PageTitle } from '@/components/ui/page-title'

type Props = {
    // The profile the server prefetched. The shell's mode toggle creates the profile query before
    // the page hydrates, so the hydrated data only lands after commit; this covers the first render.
    initialProfile?: ProfileDTO | null
    // Null in the static shell, where the mode is unknown: only the header is drawn.
    loadingMode?: DashboardMode | null
    loadingView?: TriathlonView
}

type BodyProps = {
    profile: ProfileDTO
}

type LoadingProps = {
    mode: DashboardMode
    view: TriathlonView
}

type HeaderProps = {
    profile: ProfileDTO | null | undefined
    loading: boolean
}

export function DashboardContent({
    initialProfile,
    loadingMode = LOADING_DASHBOARD_MODE,
    loadingView = 'overview',
}: Props) {
    const { profile } = useDashboardMode()
    const data = profile.data ?? initialProfile
    const failed = !data && !profile.isPending

    return (
        <div data-testid="dashboard-content" aria-busy={!data} className="space-y-6">
            <DashboardHeader profile={data} loading={!data && !failed} />
            {data ? (
                <DashboardBody profile={data} />
            ) : failed || loadingMode === null ? null : (
                <DashboardLoading mode={loadingMode} view={loadingView} />
            )}
        </div>
    )
}

function DashboardHeader({ profile, loading }: HeaderProps) {
    return (
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
                {loading ? (
                    <Skeleton
                        data-testid="dashboard-title-loading"
                        className="h-10 w-72 max-w-full"
                    />
                ) : (
                    // The hour can roll over between the server render and hydration.
                    <PageTitle data-testid="dashboard-title" suppressHydrationWarning>
                        {profile
                            ? greetingFor(profile.displayName, hourIn(profile.timezone))
                            : 'Hello'}
                    </PageTitle>
                )}
                <p className="max-w-[65ch] text-sm text-muted-foreground">
                    A clear view of your recent training and how it is building over time.
                </p>
            </div>
            <ActivityActions inline />
        </header>
    )
}

// The range is read from the URL here, not above: the header and the loading layouts never need
// it, so they prerender into the static shell (reading the URL there would suspend the page).
function DashboardBody({ profile }: BodyProps) {
    const { range } = useProgressRange()
    const today = todayIn(profile.timezone)

    if (profile.dashboardMode === 'triathlon')
        return <TriathlonDashboard range={range} today={today} />

    return (
        <div className="space-y-4">
            <div data-testid="dashboard-overview" className="space-y-4">
                <WeekStrip today={today} mode="strength" />
                <WeeklyGoalsCard today={today} mode="strength" />
            </div>
            <StrengthProgress range={range} />
        </div>
    )
}

// Strength has no tabs, so it ignores the view.
function DashboardLoading({ mode, view }: LoadingProps) {
    if (mode === 'triathlon') return <TriathlonDashboardLoading view={view} />

    return (
        <>
            <div data-testid="dashboard-overview" className="space-y-4">
                <WeekStripLoading mode="strength" />
                <WeeklyGoalsCardLoading />
            </div>
            <StrengthProgressLoading />
        </>
    )
}
