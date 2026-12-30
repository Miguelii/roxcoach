'use client'

import Link from 'next/link'
import { useQueryStates } from 'nuqs'
import { IconArrowsLeftRight, IconChevronRight } from '@tabler/icons-react'
import { formatDuration, formatPace, formatSpeed } from '@roxcoach/bff/core/utils/formatters.utils'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import { ActivityLink } from '@/components/activity-link'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { KINDS } from '@/modules/calendar/constants/kinds.constants'
import { compareRunsHref } from '@/modules/compare-runs/utils/compare-params.utils'
import {
    DASHBOARD_SEARCH_PARAMS,
    serializeDashboardSearchParams,
} from '@/modules/dashboard/constants/dashboard.constants'
import { dayLabel } from '@/modules/dashboard-progress/utils/progress.utils'

type Props = {
    items: CalendarItem[]
    categories: readonly FeedCategory[]
}

type FeedCategory = 'run' | 'ride'

type FeedLabels = {
    prefix: string
    testId: string
    title: string
}

type LoadingProps = {
    categories: readonly FeedCategory[]
}

type KindChipProps = {
    category: FeedCategory
    testId: string
}

const SHOWN = 5
const TRAILING_SLOT = 'flex size-11 shrink-0 items-center justify-center text-muted-foreground'
const SECTION = 'space-y-1 rounded-[var(--radius-surface)] shadow-soft bg-card p-4'

const FEED_LABELS: Record<FeedCategory | 'mixed', FeedLabels> = {
    run: { prefix: 'recent-run', testId: 'recent-runs', title: 'Recent runs' },
    ride: { prefix: 'recent-ride', testId: 'recent-rides', title: 'Recent rides' },
    mixed: { prefix: 'recent-activity', testId: 'recent-activities', title: 'Recent activities' },
}

const isFeedCategory = (category: string, categories: readonly FeedCategory[]) =>
    categories.some((feedCategory) => feedCategory === category)

const feedLabels = (categories: readonly FeedCategory[]) => {
    const [only] = categories
    return categories.length === 1 && only !== undefined ? FEED_LABELS[only] : FEED_LABELS.mixed
}

export function RecentActivities({ items, categories }: Props) {
    const { prefix, testId: sectionTestId, title } = feedLabels(categories)
    const [openView] = useQueryStates(DASHBOARD_SEARCH_PARAMS)
    const dashboardHref = serializeDashboardSearchParams('/dashboard', openView)
    const mixed = categories.length > 1
    const runs = items
        .flatMap((item) =>
            item.type === 'activity' && isFeedCategory(item.activity.category, categories)
                ? [item.activity]
                : []
        )
        .toSorted((a, b) => b.startedAt.localeCompare(a.startedAt))
        .slice(0, SHOWN)

    if (runs.length === 0) return null

    return (
        <section data-testid={sectionTestId} aria-label={title} className={SECTION}>
            <h2 className="display pb-2 text-lg">{title}</h2>
            <ul className="divide-y divide-hairline">
                {runs.map((run) => (
                    <li key={run.id} className="flex items-center">
                        <ActivityLink
                            activityId={run.id}
                            prefetchOn="viewport"
                            data-testid={`${prefix}-${run.id}`}
                            className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 transition-colors hover:bg-muted/50"
                        >
                            <div className="min-w-0 flex-1 space-y-0.5">
                                {mixed ? (
                                    <KindChip
                                        category={run.category === 'ride' ? 'ride' : 'run'}
                                        testId={`${prefix}-${run.id}-kind`}
                                    />
                                ) : null}
                                <p className="text-sm font-medium break-words">{run.name}</p>
                                <p className="text-xs text-muted-foreground">
                                    {dayLabel(run.localDate)}
                                    {formatDuration(run.movingTimeS) === null
                                        ? ''
                                        : `, ${formatDuration(run.movingTimeS)}`}
                                </p>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                                <p className="display text-xl">
                                    {((run.distanceM ?? 0) / 1000).toFixed(1)}
                                    <span className="text-xs text-muted-foreground"> km</span>
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {(run.category === 'ride'
                                        ? formatSpeed(run.avgSpeedMps)
                                        : formatPace(run.avgSpeedMps)) ?? '-'}
                                </p>
                            </div>
                            {run.category === 'ride' && (
                                <span className={TRAILING_SLOT}>
                                    <IconChevronRight className="size-4" aria-hidden="true" />
                                </span>
                            )}
                        </ActivityLink>
                        {run.category === 'run' && (
                            <Link
                                href={compareRunsHref(run.id, dashboardHref)}
                                data-testid={`${prefix}-${run.id}-compare`}
                                aria-label={`Compare ${run.name}, ${dayLabel(run.localDate)}`}
                                className={cn(
                                    TRAILING_SLOT,
                                    'ml-3 rounded-full outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'
                                )}
                            >
                                <IconArrowsLeftRight className="size-4" aria-hidden="true" />
                            </Link>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    )
}

function KindChip({ category, testId }: KindChipProps) {
    const { Icon, tone, label } = KINDS[category]
    return (
        <span
            data-testid={testId}
            data-tone={tone}
            className="inline-flex items-center gap-1 rounded-full bg-tone-soft px-2 py-0.5 text-[11px] font-semibold uppercase text-tone-deep"
        >
            <Icon className="size-3.5" aria-hidden="true" /> {label}
        </span>
    )
}

export function RecentActivitiesLoading({ categories }: LoadingProps) {
    const { title } = feedLabels(categories)

    return (
        <section aria-label={title} aria-busy className={SECTION}>
            <h2 data-testid="recent-activities-loading" className="display pb-2 text-lg">
                {title}
            </h2>
            <ul className="divide-y divide-hairline">
                {['first', 'second', 'third'].map((row) => (
                    <li key={row} className="flex min-h-14 items-center gap-3 py-2.5">
                        <div className="flex-1 space-y-1.5">
                            <Skeleton className="h-4 w-40" />
                            <Skeleton className="h-3 w-24" />
                        </div>
                        <Skeleton className="h-6 w-14" />
                    </li>
                ))}
            </ul>
        </section>
    )
}
