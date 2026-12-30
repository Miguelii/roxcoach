import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { dehydrate, HydrationBoundary } from '@tanstack/react-query'
import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import { getServerTrpc } from '@/lib/trpc-server'
import type { DashboardMode } from '@roxcoach/bff/core/constants/athlete.constants'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    DASHBOARD_MODE_COOKIE,
    LOADING_DASHBOARD_MODE,
    loadProgressSearchParams,
    type TriathlonView,
} from '@/modules/dashboard/constants/dashboard.constants'
import { DashboardContent } from '@/modules/dashboard/components/dashboard-content'
import { modeFromCookie, weekStripWindow } from '@/modules/dashboard/utils/dashboard.utils'

type Props = PageProps<'/dashboard'>

type RememberedModeProps = Pick<Props, 'searchParams'>

type PrefetchedDashboardProps = {
    loadingMode: DashboardMode
    range: ProgressRange
    view: TriathlonView
}

export const metadata: Metadata = { title: 'Dashboard' }

export default function DashboardPage({ searchParams }: Props) {
    return (
        <main className="main-container-lg">
            <Suspense fallback={<DashboardContent loadingMode={null} />}>
                <DashboardWithRememberedMode searchParams={searchParams} />
            </Suspense>
        </main>
    )
}

// The cookie gives the mode without a query, so a strength athlete never sees the triathlon loading
// layout first. A cookie of a retired mode is no mode, so it falls back to triathlon. The URL gives
// the triathlon tab, so its loading layout is the tab that opens.
async function DashboardWithRememberedMode({ searchParams }: RememberedModeProps) {
    const loadingMode =
        modeFromCookie((await cookies()).get(DASHBOARD_MODE_COOKIE)?.value) ??
        LOADING_DASHBOARD_MODE
    const { range, view } = await loadProgressSearchParams(searchParams)

    return (
        <Suspense fallback={<DashboardContent loadingMode={loadingMode} loadingView={view} />}>
            <PrefetchedDashboard loadingMode={loadingMode} range={range} view={view} />
        </Suspense>
    )
}

// Reads what the first paint needs on the server (profile, then the calendar window and the
// progress for the current mode, or for the open triathlon tab, in parallel) and hands it to the
// client cache, so the page opens with data instead of two client round-trips. A failed read is
// left out and the client query fetches it again with its own loading and error states.
async function PrefetchedDashboard({ loadingMode, range, view }: PrefetchedDashboardProps) {
    // The procedures run on Effect, whose clock reads `Date.now()`, so wait for the real request
    // first.
    await connection()
    const { queryClient, trpc } = getServerTrpc()
    const profile = await queryClient
        .query(trpc.athlete.getProfile.queryOptions())
        .catch(() => null)

    const prefetchProgress = (mode: DashboardMode) => {
        if (mode === 'strength')
            return queryClient.query(trpc.training.getStrengthProgress.queryOptions({ range }))
        if (view === 'run')
            return Promise.all([
                queryClient.query(trpc.training.getRunProgress.queryOptions({ range })),
                queryClient
                    .query(trpc.training.getPersonalBests.queryOptions({ range, sport: 'run' }))
                    .catch(() => null),
            ])
        if (view === 'bike')
            return Promise.all([
                queryClient.query(trpc.training.getRideProgress.queryOptions({ range })),
                queryClient
                    .query(trpc.training.getPersonalBests.queryOptions({ range, sport: 'ride' }))
                    .catch(() => null),
            ])
        return Promise.all([
            queryClient.query(trpc.training.getNextRace.queryOptions()),
            queryClient
                .query(trpc.training.getRunProgress.queryOptions({ range }))
                .catch(() => null),
        ])
    }

    if (profile) {
        const today = todayIn(profile.timezone)
        // A prefetch only fills the cache, so its error is swallowed (the client query retries).
        await Promise.all([
            queryClient
                .query(trpc.training.getCalendar.queryOptions(weekStripWindow(today)))
                .catch(() => null),
            prefetchProgress(profile.dashboardMode).catch(() => null),
        ])
    }

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <DashboardContent
                initialProfile={profile}
                loadingMode={loadingMode}
                loadingView={view}
            />
        </HydrationBoundary>
    )
}
