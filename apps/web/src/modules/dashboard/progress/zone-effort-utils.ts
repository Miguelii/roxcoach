import type { HrZoneBounds } from '@roxcoach/bff/core/constants/hr-zones.constants'
import {
    MIN_ZONE_COMPARISON_RUNS,
    MIN_ZONE_COMPARISON_S,
} from '@roxcoach/bff/core/constants/progress.constants'
import { formatClock, formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import type {
    RunVolumeDTO,
    RunPeriodDTO,
    ZoneComparisonDTO,
    ZoneEffortDTO,
    ZoneEffortPeriodDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { dateRangeLabel, PACE_STEADY_SECONDS } from '@/modules/dashboard/progress/progress-utils'

type EffortDirection = 'faster' | 'slower' | 'same'

export type EffortChange = { direction: EffortDirection | null; text: string }

export const NOT_ENOUGH_TEXT = 'Not enough data to compare'
export const MINIMUM_TEXT = `Needs ${MIN_ZONE_COMPARISON_S / 60} min and ${MIN_ZONE_COMPARISON_RUNS} runs in each period.`

const runCount = (runs: number) => `${runs} ${runs === 1 ? 'run' : 'runs'}`

export const zoneBoundsText = ({ fromBpm, toBpm }: HrZoneBounds) => {
    if (toBpm === null) return `from ${fromBpm} bpm`
    if (fromBpm === 0) return `up to ${toBpm} bpm`
    return `${fromBpm} to ${toBpm} bpm`
}

export const effortChange = ({ isComparable, recent, previous }: ZoneEffortDTO): EffortChange => {
    if (!isComparable || recent.paceSecPerKm === null || previous.paceSecPerKm === null)
        return { direction: null, text: NOT_ENOUGH_TEXT }

    const delta = Math.round(recent.paceSecPerKm) - Math.round(previous.paceSecPerKm)
    if (Math.abs(delta) <= PACE_STEADY_SECONDS) return { direction: 'same', text: 'About the same' }
    const direction = delta < 0 ? 'faster' : 'slower'
    return { direction, text: `${formatClock(Math.abs(delta)) ?? ''} ${direction}` }
}

const evidenceText = (
    { sessions, runsWithHeartRate }: RunPeriodDTO,
    effort: ZoneEffortPeriodDTO
) => {
    if (effort.runs > 0) return `${runCount(effort.runs)}, ${Math.floor(effort.minutes)} min`
    if (sessions === 0) return 'no recorded runs'
    if (runsWithHeartRate === 0) return `no heart rate data in ${runCount(sessions)}`
    return 'no runs in this zone'
}

export const recentPeriodText = ({ recent }: RunVolumeDTO, effort: ZoneEffortDTO) =>
    `${dateRangeLabel(recent.from, recent.to)}: ${evidenceText(recent, effort.recent)}`

export const previousPeriodText = (
    { previous }: RunVolumeDTO,
    { isComparable, previous: effort }: ZoneEffortDTO
) => {
    const pace = isComparable ? `${formatPaceSeconds(effort.paceSecPerKm) ?? ''}, ` : ''
    return `${dateRangeLabel(previous.from, previous.to)}: ${pace}${evidenceText(previous, effort)}`
}

const coverageOf = ({ sessions, runsWithHeartRate }: RunPeriodDTO) =>
    `Heart rate data in ${runsWithHeartRate} of ${runCount(sessions)}`

export const coverageText = ({ recent, previous }: RunVolumeDTO) => {
    if (previous.sessions === 0) return recent.sessions === 0 ? null : `${coverageOf(recent)}.`
    if (recent.sessions === 0)
        return `${coverageOf(previous)} from ${dateRangeLabel(previous.from, previous.to)}.`
    return `${coverageOf(recent)}, ${previous.runsWithHeartRate} of ${previous.sessions} before.`
}

export const effortSentence = ({ recent, previous }: ZoneComparisonDTO, effort: ZoneEffortDTO) => {
    const { direction, text } = effortChange(effort)
    if (direction === null) return `Z${effort.zone}: not enough data to compare.`
    const change = direction === 'same' ? 'about the same as' : `${text} than`
    return `Z${effort.zone} pace ${formatPaceSeconds(effort.recent.paceSecPerKm) ?? ''} from ${dateRangeLabel(recent.from, recent.to)}, ${change} ${dateRangeLabel(previous.from, previous.to)}.`
}
