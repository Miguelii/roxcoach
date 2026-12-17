import type { ReactNode } from 'react'
import { InfoTip } from '@/components/ui/info-tip'
import { Skeleton } from '@/components/ui/skeleton'

type Props = {
    title: string
    // Null while the data loads: the card keeps its title and shows a placeholder line.
    // Left out when the card opens its body with its own summary.
    takeaway?: string | null
    testId: string
    action?: ReactNode
    controls?: ReactNode
    info?: ReactNode
    children: ReactNode
}

export function ChartCard({ title, takeaway, testId, action, controls, info, children }: Props) {
    return (
        <section
            data-testid={testId}
            aria-label={title}
            aria-busy={takeaway === null}
            className="flex min-w-0 flex-col gap-4 rounded-[var(--radius-surface)] shadow-soft bg-card p-4 md:p-5"
        >
            <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1 sm:flex-1">
                    <div className="flex items-center gap-1.5">
                        <h2 className="display text-xl">{title}</h2>
                        {info === undefined ? null : (
                            <InfoTip label={title} testId={`${testId}-info`}>
                                {info}
                            </InfoTip>
                        )}
                    </div>
                    {takeaway === null ? (
                        <Skeleton
                            data-testid={`${testId}-takeaway-loading`}
                            className="mt-1.5 h-4 w-64 max-w-full"
                        />
                    ) : takeaway === undefined ? null : (
                        <p
                            data-testid={`${testId}-takeaway`}
                            className="text-sm text-muted-foreground"
                        >
                            {takeaway}
                        </p>
                    )}
                </div>
                {action}
            </header>
            {controls}
            {children}
        </section>
    )
}
