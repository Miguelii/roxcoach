'use client'

import { useQuery } from '@tanstack/react-query'
import { todayIn } from '@roxcoach/bff/core/utils/date.utils'
import { ActivityActions } from '@/components/activity-actions'
import { Skeleton } from '@/components/ui/skeleton'
import { useTRPC } from '@/lib/trpc'
import { Calendar } from '@/modules/calendar/components/calendar'
import { PageTitle } from '@/components/ui/page-title'

type Props = {
    initialTimezone?: string | null
}

export function CalendarPageContent({ initialTimezone }: Props) {
    const trpc = useTRPC()
    const timezone = useQuery(
        trpc.athlete.getProfile.queryOptions(undefined, {
            select: (profile) => profile.timezone,
            meta: { errorMessage: 'Could not load your profile.' },
        })
    )
    // The shell's mode toggle and the Suspense fallback create the profile query before the page
    // hydrates, so the hydrated profile only lands after commit: render from the server timezone
    // until the client query has it.
    const timezoneData = timezone.data ?? initialTimezone ?? undefined

    if (timezone.isPending && timezoneData === undefined) {
        return (
            <div data-testid="calendar-page-skeleton" className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                    <Skeleton className="h-10 w-40" />
                    <Skeleton className="h-10 w-40 rounded-full" />
                </div>
                <Skeleton className="h-[36rem] rounded-[var(--radius-surface)]" />
            </div>
        )
    }

    if (timezoneData === undefined) return null

    return (
        <div data-testid="calendar-page-content" className="space-y-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-2">
                    <PageTitle data-testid="calendar-page-title">Calendar</PageTitle>
                    <p className="text-sm text-muted-foreground">
                        Review your training and add completed activities.
                    </p>
                </div>
                <ActivityActions />
            </header>
            <Calendar today={todayIn(timezoneData)} />
        </div>
    )
}
