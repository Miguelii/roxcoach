import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import type { ComparedMetric } from '@/modules/compare-runs/utils/compare-metrics.utils'
import {
    METRIC_LABELS,
    RUN_PLACES,
    type MetricId,
} from '@/modules/compare-runs/constants/compare-runs.constants'
import { RunMarker } from '@/modules/compare-runs/components/run-marker'

type Props = { metrics: ComparedMetric[] | null }

const RUNS = ['first', 'second'] as const
const METRIC_IDS: MetricId[] = [
    'pace',
    'hr',
    'distance',
    'moving-time',
    'elapsed-time',
    'elevation',
]
const FULL_WIDTH_ON_PHONE = new Set<MetricId>(['pace', 'elevation'])

export function CompareTiles({ metrics }: Props) {
    return (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {METRIC_IDS.map((id) => {
                const metric = metrics?.find((item) => item.id === id) ?? null
                const testId = `compare-tile-${id}`
                return (
                    <section
                        key={id}
                        data-testid={testId}
                        aria-label={METRIC_LABELS[id]}
                        className={cn(
                            'flex min-w-0 flex-col gap-2 rounded-[var(--radius-surface-inner)] bg-card p-4 shadow-soft',
                            FULL_WIDTH_ON_PHONE.has(id) && 'col-span-2 lg:col-span-1'
                        )}
                    >
                        <h3 className="text-sm text-muted-foreground">{METRIC_LABELS[id]}</h3>
                        {metric === null ? (
                            <div aria-busy className="space-y-2">
                                <Skeleton className="h-7 w-4/5" />
                                <Skeleton className="h-4 w-2/5" />
                                <Skeleton className="h-4 w-2/5" />
                            </div>
                        ) : (
                            <>
                                <p
                                    data-testid={`${testId}-difference`}
                                    className={cn(
                                        'display text-xl break-words sm:text-2xl',
                                        metric.difference === null && 'text-muted-foreground'
                                    )}
                                >
                                    {metric.difference ?? 'Cannot compare'}
                                </p>
                                <div className="mt-auto space-y-1 text-sm">
                                    {RUNS.map((run) => (
                                        <p key={run} className="flex items-center gap-2">
                                            <RunMarker run={run} />
                                            <span className="sr-only">{RUN_PLACES[run]}</span>
                                            <span
                                                data-testid={`${testId}-${run}`}
                                                className={cn(
                                                    'tabular-nums',
                                                    metric[run] === null && 'text-muted-foreground'
                                                )}
                                            >
                                                {metric[run] ?? 'Unavailable'}
                                            </span>
                                        </p>
                                    ))}
                                </div>
                            </>
                        )}
                    </section>
                )
            })}
        </div>
    )
}
