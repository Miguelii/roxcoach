import type { RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'

export const MAX_DISTANCE_DIFFERENCE_PERCENT = 10
export const MAX_CLIMB_DIFFERENCE_M_PER_KM = 10
export const MIN_KM_LAP_M = 950
export const MAX_KM_LAP_M = 1050

export const RUN_TYPE_LABELS: Record<RunType, string> = {
    long: 'Long run',
    fast: 'Fast run',
    chill: 'Chill run',
}

export const RUN_LINES: Record<'first' | 'second', { color: string; dash?: string }> = {
    first: { color: 'var(--color-blue)' },
    second: { color: 'var(--color-slate)', dash: '5 3' },
}
