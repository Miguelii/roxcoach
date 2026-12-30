'use client'

import dynamic from 'next/dynamic'
import type { IntensityDTO, ZoneSharesDTO } from '@roxcoach/bff/modules/training/types/progress'
import type { ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { Skeleton } from '@/components/ui/skeleton'
import { ZONE_STYLES } from '@/lib/constants'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import { ChartFrame } from '@/modules/dashboard-progress/components/shared/chart-frame'
import { MINIMUM_TEXT, NOT_ENOUGH_TEXT } from '@/modules/dashboard-progress/utils/zone-effort.utils'

type Props = {
    intensity: IntensityDTO | null
}

type IntensityGroup = {
    key: 'easy' | 'moderate' | 'hard'
    label: string
    zonesLabel: string
    zones: ZoneNumber[]
}

type SharesProps = {
    recent: ZoneSharesDTO
    previous: ZoneSharesDTO | null
}

const ChartSkeleton = () => <Skeleton className="h-full w-full" />

const TrainingIntensityChart = dynamic(
    () =>
        import('@/modules/dashboard-progress/components/run/training-intensity-chart').then(
            (module) => module.TrainingIntensityChart
        ),
    { ssr: false, loading: ChartSkeleton }
)

export const INTENSITY_TITLE = 'Training intensity'
const INTENSITY_INFO =
    'Each bar is that week and the three before it. The dashed line marks 80% easy, a common rule of thumb. Runs without heart rate are left out.'

const GROUPS: IntensityGroup[] = [
    { key: 'easy', label: 'Easy', zonesLabel: 'Z1-Z2', zones: [1, 2] },
    { key: 'moderate', label: 'Moderate', zonesLabel: 'Z3', zones: [3] },
    { key: 'hard', label: 'Hard', zonesLabel: 'Z4-Z5', zones: [4, 5] },
]

const shareOf = (shares: ZoneSharesDTO, zones: ZoneNumber[]) =>
    zones.reduce((sum, zone) => sum + shares[zone], 0)

const takeawayText = (previous: ZoneSharesDTO | null) =>
    previous === null ? 'Last 4 weeks' : 'Last 4 weeks against the 4 before'

const figureLabel = (recent: ZoneSharesDTO | null) =>
    recent === null
        ? 'Share of easy, moderate and hard running time per week.'
        : `Last 4 weeks: ${GROUPS.map(({ label, zones }) => `${shareOf(recent, zones)}% ${label.toLowerCase()}`).join(', ')}.`

function IntensityShares({ recent, previous }: SharesProps) {
    return (
        <dl className="grid grid-cols-3 gap-2">
            {GROUPS.map(({ key, label, zonesLabel, zones }) => (
                <div key={key} data-testid={`training-intensity-${key}`} className="min-w-0">
                    <dt className="flex items-baseline gap-1.5 text-sm">
                        <span aria-hidden="true" className="flex shrink-0 gap-0.5">
                            {zones.map((zone) => (
                                <span
                                    key={zone}
                                    data-testid={`training-intensity-swatch-${zone}`}
                                    className="size-2.5 rounded-[3px]"
                                    style={{ backgroundColor: ZONE_STYLES[zone].color }}
                                />
                            ))}
                        </span>
                        <span className="flex min-w-0 flex-col sm:flex-row sm:gap-x-1.5">
                            <span>{label}</span>
                            <span className="text-muted-foreground">{zonesLabel}</span>
                        </span>
                    </dt>
                    <dd
                        data-testid={`training-intensity-${key}-share`}
                        className="display text-2xl tabular-nums"
                    >
                        {shareOf(recent, zones)}%
                    </dd>
                    {previous === null ? null : (
                        <dd
                            data-testid={`training-intensity-${key}-before`}
                            className="text-sm text-muted-foreground tabular-nums"
                        >
                            {shareOf(previous, zones)}% before
                        </dd>
                    )}
                </div>
            ))}
        </dl>
    )
}

export function TrainingIntensityCard({ intensity }: Props) {
    if (intensity === null || intensity.weeks.every(({ shares }) => shares === null)) return null
    const { recent, previous, weeks } = intensity

    return (
        <ChartCard
            testId="training-intensity"
            title={INTENSITY_TITLE}
            takeaway={recent === null ? undefined : takeawayText(previous)}
            info={INTENSITY_INFO}
        >
            {recent === null ? (
                <p
                    data-testid="training-intensity-not-enough"
                    className="text-sm text-muted-foreground"
                >
                    {NOT_ENOUGH_TEXT}. {MINIMUM_TEXT}
                </p>
            ) : (
                <IntensityShares recent={recent} previous={previous} />
            )}
            <ChartFrame testId="training-intensity-figure" label={figureLabel(recent)}>
                <TrainingIntensityChart weeks={weeks} />
            </ChartFrame>
        </ChartCard>
    )
}
