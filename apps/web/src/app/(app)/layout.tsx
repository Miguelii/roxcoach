import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { getCachedClaims } from '@roxcoach/bff/modules/auth/services/get-cached-claims.service'
import { AppShell, type ShellSession } from '@/components/app-shell'
import { AppShellSkeleton } from '@/components/app-shell-skeleton'
import { CoachChat } from '@/modules/coach/components/coach-chat'
import { CoachPanelProvider } from '@/modules/coach/components/coach-panel-context'
import { COACH_ENABLED_COOKIE } from '@/modules/coach/constants/coach.constants'
import { DASHBOARD_MODE_COOKIE } from '@/modules/dashboard/constants/dashboard.constants'
import { modeFromCookie } from '@/modules/dashboard/utils/dashboard.utils'

// The admin flag only decides whether the Logs link is shown: the proxy and adminProcedure gate
// the page and its data. getClaims() checks the token expiry with Date.now(), which Cache
// Components only allows after connection().
async function loadShellSession(): Promise<ShellSession> {
    await connection()
    const [cookieStore, claims] = await Promise.all([cookies(), getCachedClaims()])
    return {
        isAdmin: claims?.isAdmin ?? false,
        coachEnabled: cookieStore.get(COACH_ENABLED_COOKIE)?.value !== '0',
        dashboardMode: modeFromCookie(cookieStore.get(DASHBOARD_MODE_COOKIE)?.value),
    }
}

// The session is never awaited here, so the shell and each page's loading state prerender into
// the static shell. The outer boundary catches pages whose shell cannot prerender (usePathname
// suspends on a dynamic param such as /activities/[id]).
export default function AppLayout({ children }: LayoutProps<'/'>) {
    const session = loadShellSession()

    return (
        <Suspense fallback={<AppShellSkeleton />}>
            <CoachPanelProvider initialEnabled={session.then(({ coachEnabled }) => coachEnabled)}>
                <AppShell session={session}>{children}</AppShell>
                <Suspense fallback={null}>
                    <CoachChat />
                </Suspense>
            </CoachPanelProvider>
        </Suspense>
    )
}
