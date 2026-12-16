import type {
    RunProgressDTO,
    ZoneComparisonDTO,
    ZoneEffortDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type MissingPaceKind = 'no-runs' | 'no-heart-rates' | 'no-heart-rate-data' | 'not-enough'

export type SummaryPace =
    | { kind: 'compared'; effort: ZoneEffortDTO; isMostRunZone: boolean }
    | { kind: MissingPaceKind }

const minutesOf = ({ recent, previous }: ZoneEffortDTO) => recent.minutes + previous.minutes

const mostRunComparableZone = ({ zones }: ZoneComparisonDTO) =>
    zones
        .filter(({ isComparable }) => isComparable)
        .toSorted((a, b) => minutesOf(b) - minutesOf(a) || a.zone - b.zone)[0]

export const summaryPace = ({
    volume: { recent, previous },
    zoneComparison,
}: Pick<RunProgressDTO, 'volume' | 'zoneComparison'>): SummaryPace => {
    if (recent.sessions + previous.sessions === 0) return { kind: 'no-runs' }
    if (zoneComparison === null) return { kind: 'no-heart-rates' }
    if (recent.runsWithHeartRate + previous.runsWithHeartRate === 0)
        return { kind: 'no-heart-rate-data' }

    const effort = mostRunComparableZone(zoneComparison)
    if (effort === undefined) return { kind: 'not-enough' }
    const isMostRunZone = zoneComparison.zones.every((zone) => minutesOf(zone) <= minutesOf(effort))
    return { kind: 'compared', effort, isMostRunZone }
}
