import type { RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'

export const MAX_DISTANCE_DIFFERENCE_PERCENT = 10
export const MAX_CLIMB_DIFFERENCE_M_PER_KM = 10

export const RUN_TYPE_LABELS: Record<RunType, string> = {
    long: 'Long run',
    fast: 'Fast run',
    chill: 'Chill run',
}
