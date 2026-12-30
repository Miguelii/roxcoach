import {
    MIN_RUN_TYPE_COMPARISON_RUNS,
    ROLLING_WEEKS,
    type ProgressRange,
} from '@roxcoach/bff/core/constants/progress.constants'
import type { RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import type {
    RunTypeEffortDTO,
    RunTypeEffortPeriodDTO,
    RunTypePaceDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { rangeLabel } from '@/modules/dashboard-progress/utils/progress.utils'
import {
    effortChange,
    NOT_ENOUGH_TEXT,
    runCount,
} from '@/modules/dashboard-progress/utils/zone-effort.utils'

export type RunTypeTab = RunType | 'none'

const TAB_LABELS: Record<RunTypeTab, string> = {
    chill: 'Chill',
    long: 'Long',
    fast: 'Fast',
    none: 'No type',
}

export const tabOf = ({ runType }: Pick<RunTypePaceDTO, 'runType'>): RunTypeTab => runType ?? 'none'

export const tabLabel = (tab: RunTypeTab) => TAB_LABELS[tab]

/** The type with the most runs, and the runs without a type only when there is nothing else. */
export const defaultRunTypePace = (paces: RunTypePaceDTO[]): RunTypePaceDTO | undefined =>
    paces.filter(({ runType }) => runType !== null).toSorted((a, b) => b.runs - a.runs)[0] ??
    paces[0]

export const runTypePaceSummary = (
    { runType, paceSecPerKm, runs }: RunTypePaceDTO,
    range: ProgressRange
) => {
    const name = runType === null ? 'Runs with no type' : `${TAB_LABELS[runType]} runs`
    return `${name}: average ${formatPaceSeconds(paceSecPerKm) ?? '-'} over ${rangeLabel(range)}, ${runCount(runs)}.`
}

const periodText = ({ paceSecPerKm, runs }: RunTypeEffortPeriodDTO) =>
    `${formatPaceSeconds(paceSecPerKm) ?? '-'} in ${runCount(runs)}`

export const runTypeChangeText = (effort: RunTypeEffortDTO) => {
    if (effort.runType === null)
        return 'Runs with no type can be very different, so their pace is not compared.'
    if (!effort.isComparable)
        return `${NOT_ENOUGH_TEXT} the last ${ROLLING_WEEKS} weeks with the ${ROLLING_WEEKS} before. Needs ${MIN_RUN_TYPE_COMPARISON_RUNS} ${effort.runType} runs in each period.`
    return `${effortChange(effort).text}: ${periodText(effort.recent)} in the last ${ROLLING_WEEKS} weeks, ${periodText(effort.previous)} in the ${ROLLING_WEEKS} before.`
}
