import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import {
    MAX_CLIMB_DIFFERENCE_M_PER_KM,
    MAX_DISTANCE_DIFFERENCE_PERCENT,
    RUN_TYPE_LABELS,
} from '@/modules/compare-runs/constants'
import { nameLabels, type RunLabels } from '@/modules/compare-runs/run-labels'
import { elevationGainOf, paceSPerKmOf, positiveOrNull } from '@/modules/compare-runs/run-values'

export type CompareCheck = {
    id: 'distance' | 'climb' | 'run-type' | 'pace-measure'
    outcome: 'ok' | 'differs' | 'unchecked'
    message: string | null
}

type CheckResult = Omit<CompareCheck, 'id'>

const OK: CheckResult = { outcome: 'ok', message: null }

const differs = (message: string): CheckResult => ({ outcome: 'differs', message })

const unchecked = (
    what: string,
    firstMissing: boolean,
    secondMissing: boolean,
    names: RunLabels,
    subject = 'it'
): CheckResult => {
    const missingIn =
        firstMissing && secondMissing ? 'both runs' : firstMissing ? names.first : names.second
    return {
        outcome: 'unchecked',
        message: `${what} is unavailable for ${missingIn}, so ${subject} was not checked.`,
    }
}

const checkDistance = (first: ActivityDTO, second: ActivityDTO, names: RunLabels) => {
    const firstM = positiveOrNull(first.distanceM)
    const secondM = positiveOrNull(second.distanceM)
    if (firstM === null || secondM === null)
        return unchecked('Distance', firstM === null, secondM === null, names)

    const shorter = Math.min(firstM, secondM)
    const gapPercentOfShorter = (Math.max(firstM, secondM) - shorter) * 100
    if (gapPercentOfShorter <= shorter * MAX_DISTANCE_DIFFERENCE_PERCENT) return OK
    return differs(`Distance differs by ${Math.round(gapPercentOfShorter / shorter)}%.`)
}

const checkClimb = (first: ActivityDTO, second: ActivityDTO, names: RunLabels) => {
    const firstGainM = elevationGainOf(first)
    const secondGainM = elevationGainOf(second)
    if (firstGainM === null || secondGainM === null)
        return unchecked(
            'Elevation gain',
            firstGainM === null,
            secondGainM === null,
            names,
            'the climb'
        )

    const firstM = positiveOrNull(first.distanceM)
    const secondM = positiveOrNull(second.distanceM)
    if (firstM === null || secondM === null)
        return unchecked('Distance', firstM === null, secondM === null, names, 'the climb')

    const firstClimb = (firstGainM * 1000) / firstM
    const secondClimb = (secondGainM * 1000) / secondM
    if (Math.abs(firstClimb - secondClimb) <= MAX_CLIMB_DIFFERENCE_M_PER_KM) return OK
    return differs(
        `Climb differs: ${Math.round(firstClimb)} m per km against ${Math.round(secondClimb)} m per km.`
    )
}

const checkRunType = (first: ActivityDTO, second: ActivityDTO, names: RunLabels) => {
    if (first.runType === null || second.runType === null)
        return unchecked('Run type', first.runType === null, second.runType === null, names)

    if (first.runType === second.runType) return OK
    return differs(
        `Run types differ: ${RUN_TYPE_LABELS[first.runType]} against ${RUN_TYPE_LABELS[second.runType]}.`
    )
}

const paceExcludesPauses = ({ movingTimeS, elapsedTimeS }: ActivityDTO) =>
    movingTimeS !== null && elapsedTimeS !== null && movingTimeS < elapsedTimeS

const checkPaceMeasure = (first: ActivityDTO, second: ActivityDTO, names: RunLabels) => {
    const firstMissing = paceSPerKmOf(first) === null
    const secondMissing = paceSPerKmOf(second) === null
    if (firstMissing || secondMissing)
        return unchecked('Pace', firstMissing, secondMissing, names, 'the pace measure')

    const firstExcludes = paceExcludesPauses(first)
    if (firstExcludes === paceExcludesPauses(second)) return OK
    return differs(`The pace of ${firstExcludes ? names.second : names.first} may include pauses.`)
}

export const checkRuns = (first: ActivityDTO, second: ActivityDTO): CompareCheck[] => {
    const names = nameLabels(first, second)
    return [
        { id: 'distance', ...checkDistance(first, second, names) },
        { id: 'climb', ...checkClimb(first, second, names) },
        { id: 'run-type', ...checkRunType(first, second, names) },
        { id: 'pace-measure', ...checkPaceMeasure(first, second, names) },
    ]
}
