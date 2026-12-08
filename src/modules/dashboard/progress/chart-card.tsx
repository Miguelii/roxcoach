import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { RangeTabs } from '@/modules/dashboard/progress/range-tabs'

type Props = {
    title: string
    // Null while the data loads: the card keeps its title and shows a placeholder line.
    takeaway: string | null
    testId: string
    // Drawn under the header, above the chart (the range stays in the header).
    controls?: ReactNode
    footnote?: ReactNode
    children: ReactNode
}

// One chart answers one question: a title, the one-line takeaway, the range, the chart, and a
// footnote.
export function ChartCard({ title, takeaway, testId, controls, footnote, children }: Props) {
    return (
        <section
            data-testid={testId}
            aria-label={title}
            aria-busy={takeaway === null}
            className="min-w-0 space-y-4 rounded-[var(--radius-surface)] shadow-soft bg-card p-4 md:p-5"
        >
            <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1 sm:flex-1">
                    <h2 className="display text-xl">{title}</h2>
                    {takeaway === null ? (
                        <Skeleton
                            data-testid={`${testId}-takeaway-loading`}
                            className="mt-1.5 h-4 w-64 max-w-full"
                        />
                    ) : (
                        <p
                            data-testid={`${testId}-takeaway`}
                            className="text-sm text-muted-foreground"
                        >
                            {takeaway}
                        </p>
                    )}
                </div>
                <RangeTabs testId={`${testId}-range`} label={title} />
            </header>
            {controls}
            {children}
            {footnote === undefined ? null : (
                <p className="text-xs text-muted-foreground">{footnote}</p>
            )}
        </section>
    )
}
