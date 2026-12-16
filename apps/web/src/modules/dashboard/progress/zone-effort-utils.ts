import type { HrZoneBounds } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { MIN_ZONE_RUN_S } from '@roxcoach/bff/core/constants/progress.constants'
import { formatClock, formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import type {
    ZoneComparisonDTO,
    ZoneEffortDTO,
    ZoneEffortPeriodDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { dateRangeLabel, PACE_STEADY_SECONDS } from '@/modules/dashboard/progress/progress-utils'

type EffortDirection = 'faster' | 'slower' | 'same'

export type EffortChange = { direction: EffortDirection | null; text: string }

export const zoneBoundsText = ({ fromBpm, toBpm }: HrZoneBounds) => {
    if (toBpm === null) return `from ${fromBpm} bpm`
    if (fromBpm === 0) return `up to ${toBpm} bpm`
    return `${fromBpm} to ${toBpm} bpm`
}

export const effortChange = ({ isComparable, recent, previous }: ZoneEffortDTO): EffortChange => {
    if (!isComparable || recent.paceSecPerKm === null || previous.paceSecPerKm === null)
        return { direction: null, text: 'Not enough data to compare' }

    const delta = Math.round(recent.paceSecPerKm) - Math.round(previous.paceSecPerKm)
    if (Math.abs(delta) <= PACE_STEADY_SECONDS) return { direction: 'same', text: 'About the same' }
    const direction = delta < 0 ? 'faster' : 'slower'
    return { direction, text: `${formatClock(Math.abs(delta)) ?? ''} ${direction}` }
}

const evidenceText = ({ runs, minutes }: ZoneEffortPeriodDTO) =>
    runs === 0
        ? `no runs with ${MIN_ZONE_RUN_S / 60} min in this zone`
        : `${runs} ${runs === 1 ? 'run' : 'runs'}, ${Math.floor(minutes)} min`

export const recentPeriodText = ({ recent }: ZoneComparisonDTO, effort: ZoneEffortDTO) =>
    `${dateRangeLabel(recent.from, recent.to)}: ${evidenceText(effort.recent)}`

export const previousPeriodText = (
    { previous }: ZoneComparisonDTO,
    { isComparable, previous: effort }: ZoneEffortDTO
) => {
    const pace = isComparable ? `${formatPaceSeconds(effort.paceSecPerKm) ?? ''}, ` : ''
    return `${dateRangeLabel(previous.from, previous.to)}: ${pace}${evidenceText(effort)}`
}

export const effortSentence = ({ recent, previous }: ZoneComparisonDTO, effort: ZoneEffortDTO) => {
    const { direction, text } = effortChange(effort)
    if (direction === null) return `Z${effort.zone}: not enough data to compare.`
    const change = direction === 'same' ? 'about the same as' : `${text} than`
    return `Z${effort.zone} pace ${formatPaceSeconds(effort.recent.paceSecPerKm) ?? ''} from ${dateRangeLabel(recent.from, recent.to)}, ${change} ${dateRangeLabel(previous.from, previous.to)}.`
}
