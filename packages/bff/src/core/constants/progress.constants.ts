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
// Below this a run only passed through the zone, so it does not count in the comparison.
export const MIN_ZONE_RUN_S = 60
export const MIN_ZONE_COMPARISON_S = 1200
export const MIN_ZONE_COMPARISON_RUNS = 3
export const MIN_RUN_TYPE_COMPARISON_RUNS = 3
export const MAX_EXERCISES = 12
export const STRENGTH_COMPARISON_HISTORY = 150

// The activity categories that store a track, and so have best efforts.
export const ENDURANCE_SPORTS = ['run', 'ride'] as const

export type EnduranceSport = (typeof ENDURANCE_SPORTS)[number]

export const isEnduranceSport = (category: string): category is EnduranceSport =>
    ENDURANCE_SPORTS.some((sport) => sport === category)

export const RIDE_SPORT_NAMES = ['cycling', 'biking', 'ride', 'road_biking'] as const
