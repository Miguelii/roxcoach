export const MAX_SAMPLE_GAP_S = 10
export const MIN_MOVING_SPEED_MPS = 0.5
export const PACE_BIN_S = 5
export const MIN_PACE_S_PER_KM = 150
export const MAX_PACE_S_PER_KM = 600
export const MIN_HR_BPM = 30
export const MAX_HR_BPM = 250
export const HR_SERIES_STEP_S = 5
export const TRACK_STEP_S = 5

export const PROGRESS_RANGES = ['3m', '6m', '12m'] as const
export type ProgressRange = (typeof PROGRESS_RANGES)[number]
export const DEFAULT_PROGRESS_RANGE: ProgressRange = '12m'

// Minimum time in a zone for a bucket to report a pace for it.
export const MIN_ZONE_SAMPLE_S = 300
export const ROLLING_WEEKS = 4
// The heart rate lags behind the pace at the start of a run, so a fast run spends its first minutes
// in a low zone. A shorter stay would compare those minutes instead of the effort.
export const MIN_ZONE_RUN_S = 600
export const MIN_ZONE_COMPARISON_RUNS = 3
export const MAX_EXERCISES = 12
export const STRENGTH_COMPARISON_HISTORY = 150

export const TRACK_CATEGORIES = ['run', 'ride'] as const

export const storesTrack = (category: string) =>
    TRACK_CATEGORIES.some((trackCategory) => trackCategory === category)

export const RIDE_SPORT_NAMES = ['cycling', 'biking', 'ride', 'road_biking'] as const
