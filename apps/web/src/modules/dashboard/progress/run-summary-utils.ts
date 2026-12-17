import type {
    RunProgressDTO,
    RunTypeEffortDTO,
    ZoneComparisonDTO,
    ZoneEffortDTO,
} from '@roxcoach/bff/modules/training/types/progress'

export type RunSummaryData = Pick<RunProgressDTO, 'volume' | 'zoneComparison'> & {
    runTypes: RunTypeEffortDTO[]
}

type MissingPaceKind = 'no-runs' | 'no-heart-rates' | 'no-heart-rate-data' | 'not-enough'

export type SummaryPace =
    | { kind: 'compared'; effort: ZoneEffortDTO; isMostRunZone: boolean }
    | { kind: 'compared-run-type'; effort: RunTypeEffortDTO }
    | { kind: MissingPaceKind }

const minutesOf = ({ recent, previous }: ZoneEffortDTO) => recent.minutes + previous.minutes

const mostRunComparableZone = ({ zones }: ZoneComparisonDTO) =>
    zones
        .filter(({ isComparable }) => isComparable)
        .toSorted((a, b) => minutesOf(b) - minutesOf(a) || a.zone - b.zone)[0]

const runsOf = ({ recent, previous }: RunTypeEffortDTO) => recent.runs + previous.runs

const mostRunComparableType = (runTypes: RunTypeEffortDTO[]) =>
    runTypes.filter(({ isComparable }) => isComparable).toSorted((a, b) => runsOf(b) - runsOf(a))[0]

const samePaceZone = ({
    volume: { recent, previous },
    zoneComparison,
}: Pick<RunSummaryData, 'volume' | 'zoneComparison'>): SummaryPace => {
    if (recent.sessions + previous.sessions === 0) return { kind: 'no-runs' }
    if (zoneComparison === null) return { kind: 'no-heart-rates' }
    if (recent.runsWithHeartRate + previous.runsWithHeartRate === 0)
        return { kind: 'no-heart-rate-data' }

    const effort = mostRunComparableZone(zoneComparison)
    if (effort === undefined) return { kind: 'not-enough' }
    const isMostRunZone = zoneComparison.zones.every((zone) => minutesOf(zone) <= minutesOf(effort))
    return { kind: 'compared', effort, isMostRunZone }
}

/** The pace in a heart rate zone, or in the most run type when no zone can be compared. */
export const summaryPace = ({ runTypes, ...zoneData }: RunSummaryData): SummaryPace => {
    const inZone = samePaceZone(zoneData)
    if (inZone.kind === 'compared') return inZone
    const effort = mostRunComparableType(runTypes)
    return effort === undefined ? inZone : { kind: 'compared-run-type', effort }
}
