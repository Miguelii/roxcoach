import { IconChevronRight } from '@tabler/icons-react'
import { formatDuration, formatPace, formatSpeed } from '@/_bff/core/utils/formatters.utils'
import type { CalendarItem } from '@/_bff/modules/training/types'
import { ActivityLink } from '@/components/activity-link'
import { Skeleton } from '@/components/ui/skeleton'
import { KINDS } from '@/modules/calendar/kinds'
import { dayLabel } from '@/modules/dashboard/progress/progress-utils'

type Props = {
    items: CalendarItem[]
    categories: readonly FeedCategory[]
}

type FeedCategory = 'run' | 'ride'

type KindChipProps = {
    category: FeedCategory
    testId: string
}

const SHOWN = 5
const SECTION = 'space-y-1 rounded-[var(--radius-surface)] shadow-soft bg-card p-4'

const isFeedCategory = (category: string, categories: readonly FeedCategory[]) =>
    categories.some((feedCategory) => feedCategory === category)

// The latest runs (or runs and rides) as a feed, newest first, each linking to its page.
export function RecentActivities({ items, categories }: Props) {
    const runsOnly = categories.length === 1 && categories[0] === 'run'
    const prefix = runsOnly ? 'recent-run' : 'recent-activity'
    const sectionTestId = runsOnly ? 'recent-runs' : 'recent-activities'
    const title = runsOnly ? 'Recent runs' : 'Recent activities'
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
                    <li key={run.id}>
                        <ActivityLink
                            activityId={run.id}
                            prefetchOn="viewport"
                            data-testid={`${prefix}-${run.id}`}
                            className="flex min-h-14 items-center gap-3 py-2.5 transition-colors hover:bg-muted/50"
                        >
                            <div className="min-w-0 flex-1 space-y-0.5">
                                {runsOnly ? null : (
                                    <KindChip
                                        category={run.category === 'ride' ? 'ride' : 'run'}
                                        testId={`${prefix}-${run.id}-kind`}
                                    />
                                )}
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
                            <IconChevronRight
                                className="size-4 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                            />
                        </ActivityLink>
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

/** The runs and rides feed frame with placeholder rows while the activities load. */
export function RecentActivitiesLoading() {
    return (
        <section aria-label="Recent activities" aria-busy className={SECTION}>
            <h2 data-testid="recent-activities-loading" className="display pb-2 text-lg">
                Recent activities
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
