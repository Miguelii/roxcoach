import { IconArrowDownRight, IconArrowUpRight, IconMinus } from '@tabler/icons-react'
import type { HrZoneBounds } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import type {
    RunVolumeDTO,
    ZoneComparisonDTO,
    ZoneEffortDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { dateRangeLabel } from '@/modules/dashboard/progress/progress-utils'
import {
    coverageText,
    effortChange,
    MINIMUM_TEXT,
    previousPeriodText,
    recentPeriodText,
    zoneBoundsText,
    type EffortChange,
} from '@/modules/dashboard/progress/zone-effort-utils'

type Props = {
    comparison: ZoneComparisonDTO
    volume: RunVolumeDTO
    zoneBounds: HrZoneBounds[]
    efforts: ZoneEffortDTO[]
}

type PickedZoneProps = {
    volume: RunVolumeDTO
    bounds: HrZoneBounds | undefined
    effort: ZoneEffortDTO
}

type AllZonesProps = {
    comparison: ZoneComparisonDTO
    efforts: ZoneEffortDTO[]
}

const DIRECTION_ICONS = {
    faster: IconArrowUpRight,
    slower: IconArrowDownRight,
    same: IconMinus,
}

export function DirectionIcon({ direction }: Pick<EffortChange, 'direction'>) {
    if (direction === null) return null
    const Icon = DIRECTION_ICONS[direction]
    return (
        <Icon
            data-testid={`zone-effort-icon-${direction}`}
            className="size-4 shrink-0"
            aria-hidden="true"
        />
    )
}

function PickedZone({ volume, bounds, effort }: PickedZoneProps) {
    const { direction, text } = effortChange(effort)

    return (
        <div data-testid="zone-effort" className="space-y-1">
            <p data-testid="zone-effort-zone" className="text-sm text-muted-foreground">
                Z{effort.zone}
                {bounds === undefined ? null : ` · ${zoneBoundsText(bounds)}`}
            </p>
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                {direction === null ? null : (
                    <span data-testid="zone-effort-pace" className="display text-3xl tabular-nums">
                        {formatPaceSeconds(effort.recent.paceSecPerKm)}
                    </span>
                )}
                <span
                    data-testid="zone-effort-change"
                    className="inline-flex items-center gap-1 text-sm font-medium tabular-nums"
                >
                    <DirectionIcon direction={direction} />
                    {text}
                </span>
            </p>
            <p data-testid="zone-effort-recent" className="text-sm text-muted-foreground">
                {recentPeriodText(volume, effort)}
            </p>
            <p data-testid="zone-effort-previous" className="text-sm text-muted-foreground">
                {previousPeriodText(volume, effort)}
            </p>
            {direction === null ? (
                <p data-testid="zone-effort-minimum" className="text-sm text-muted-foreground">
                    {MINIMUM_TEXT}
                </p>
            ) : null}
        </div>
    )
}

function AllZones({ comparison: { recent, previous }, efforts }: AllZonesProps) {
    return (
        <div data-testid="zone-effort" className="space-y-1">
            <p data-testid="zone-effort-periods" className="text-sm text-muted-foreground">
                {dateRangeLabel(recent.from, recent.to)} against{' '}
                {dateRangeLabel(previous.from, previous.to)}
            </p>
            <ul className="space-y-1 text-sm tabular-nums">
                {efforts.map((effort) => {
                    const { direction, text } = effortChange(effort)
                    return (
                        <li
                            key={effort.zone}
                            data-testid={`zone-effort-line-${effort.zone}`}
                            className="flex items-center gap-1"
                        >
                            <span>
                                <span className="font-medium">Z{effort.zone}</span>{' '}
                                {direction === null
                                    ? text
                                    : `${formatPaceSeconds(effort.recent.paceSecPerKm) ?? ''}, ${text.toLowerCase()}`}
                            </span>
                            <DirectionIcon direction={direction} />
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}

export function ZoneEffortSummary({ comparison, volume, zoneBounds, efforts }: Props) {
    const [effort, ...others] = efforts
    if (effort === undefined) return null
    const coverage = coverageText(volume)

    return (
        <div className="space-y-1">
            {others.length > 0 ? (
                <AllZones comparison={comparison} efforts={efforts} />
            ) : (
                <PickedZone
                    volume={volume}
                    bounds={zoneBounds.find(({ zone }) => zone === effort.zone)}
                    effort={effort}
                />
            )}
            {coverage === null ? null : (
                <p data-testid="zone-effort-coverage" className="text-sm text-muted-foreground">
                    {coverage}
                </p>
            )}
        </div>
    )
}
