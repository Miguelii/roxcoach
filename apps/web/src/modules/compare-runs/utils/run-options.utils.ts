import type { RunOptionDTO } from '@roxcoach/bff/modules/training/types'
import { positiveOrNull } from '@/modules/compare-runs/utils/run-values.utils'

export const sortRunOptions = (
    runs: RunOptionDTO[],
    referenceDistanceM: number | null,
    excludedId: string | null
) => {
    const options = runs.filter((run) => run.id !== excludedId)
    if (referenceDistanceM === null) return options

    const gapTo = (run: RunOptionDTO) => {
        const distanceM = positiveOrNull(run.distanceM)
        return distanceM === null ? Number.MAX_VALUE : Math.abs(distanceM - referenceDistanceM)
    }
    return options.toSorted((a, b) => gapTo(a) - gapTo(b))
}
