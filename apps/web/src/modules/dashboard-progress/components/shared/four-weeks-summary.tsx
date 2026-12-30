import type { EnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'
import type { SportVolumeDTO } from '@roxcoach/bff/modules/training/types/progress'
import { ChangeBadge } from '@/modules/dashboard-progress/components/shared/change-badge'
import { dateRangeLabel } from '@/modules/dashboard-progress/utils/progress.utils'
import {
    formatValue,
    valueOf,
    volumeChange,
    weeklyText,
    type Metric,
} from '@/modules/dashboard-progress/utils/volume-trend.utils'

type Props = {
    volume: SportVolumeDTO
    metric: Metric
    sport: EnduranceSport
}

export function FourWeeksSummary({ volume, metric, sport }: Props) {
    const { recent } = volume
    const { delta, text } = volumeChange(volume, metric, sport)

    return (
        <>
            <p data-testid="hero-eyebrow" className="eyebrow text-muted-foreground">
                Last 4 weeks · {dateRangeLabel(recent.from, recent.to)}
            </p>
            <p data-testid="hero-value" className="display text-5xl tabular-nums md:text-6xl">
                {formatValue(metric, valueOf(recent, metric))}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                {delta === null ? null : (
                    <ChangeBadge
                        delta={delta}
                        format={(absolute) => formatValue(metric, absolute)}
                        testId="hero-delta"
                    />
                )}
                <span data-testid="hero-change">{text}</span>
            </p>
            <p data-testid="hero-weekly" className="text-xs text-muted-foreground">
                {weeklyText(volume, metric, sport)}
            </p>
        </>
    )
}
