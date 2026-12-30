import type { EnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'
import type { SportBucketDTO } from '@roxcoach/bff/modules/training/types/progress'
import { ChangeBadge } from '@/modules/dashboard-progress/components/shared/change-badge'
import { SPORT_COPY } from '@/modules/dashboard-progress/constants/sport-copy.constants'
import {
    formatValue,
    valueOf,
    weekTitle,
    type Metric,
} from '@/modules/dashboard-progress/utils/volume-trend.utils'

type Props = {
    week: SportBucketDTO
    previous: SportBucketDTO | undefined
    metric: Metric
    sport: EnduranceSport
    isCurrent: boolean
}

export function WeekSummary({ week, previous, metric, sport, isCurrent }: Props) {
    const value = valueOf(week, metric)
    const isEmpty = week.sessions === 0

    return (
        <>
            <p data-testid="hero-eyebrow" className="eyebrow text-muted-foreground">
                {weekTitle(week.start, isCurrent)}
            </p>
            <p data-testid="hero-value" className="display text-5xl tabular-nums md:text-6xl">
                {formatValue(metric, value)}
            </p>
            {isEmpty ? (
                <p data-testid="hero-note" className="text-xs text-muted-foreground">
                    No recorded {SPORT_COPY[sport].sessions}
                </p>
            ) : null}
            {isEmpty || isCurrent ? null : (
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <ChangeBadge
                        delta={previous === undefined ? null : value - valueOf(previous, metric)}
                        format={(absolute) => formatValue(metric, absolute)}
                        testId="hero-delta"
                    />
                    <span>vs previous week</span>
                </p>
            )}
        </>
    )
}
