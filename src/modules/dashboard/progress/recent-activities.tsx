import Link from 'next/link'
import { IconChevronRight } from '@tabler/icons-react'
import { formatDuration, formatPace, formatSpeed } from '@/_bff/core/utils/formatters.utils'
import type { CalendarItem } from '@/_bff/modules/training/types'
import { dayLabel } from '@/modules/dashboard/progress/progress-utils'

type Props = {
    items: CalendarItem[]
    categories: readonly FeedCategory[]
}

type FeedCategory = 'run' | 'ride'

const SHOWN = 5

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
        <section
            data-testid={sectionTestId}
            aria-label={title}
            className="space-y-1 rounded-[var(--radius-surface)] shadow-soft bg-card p-4"
        >
            <h2 className="display pb-2 text-lg">{title}</h2>
            <ul className="divide-y divide-hairline">
                {runs.map((run) => (
                    <li key={run.id}>
                        <Link
                            href={`/activities/${run.id}`}
                            data-testid={`${prefix}-${run.id}`}
                            className="flex min-h-14 items-center gap-3 py-2.5 transition-colors hover:bg-muted/50"
                        >
                            <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="truncate text-sm font-medium">{run.name}</p>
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
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    )
}
