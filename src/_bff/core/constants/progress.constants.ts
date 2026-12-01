// Largest time step (seconds) between two samples that still counts as continuous movement.
export const MAX_SAMPLE_GAP_S = 10
// Below this speed (m/s) the athlete is considered stopped.
export const MIN_MOVING_SPEED_MPS = 0.5
// Pace histogram: bin width and the clamp range, in seconds per km.
export const PACE_BIN_S = 5
export const MIN_PACE_S_PER_KM = 150
export const MAX_PACE_S_PER_KM = 600
export const MIN_HR_BPM = 30
export const MAX_HR_BPM = 250
// Heart rate series: width of one bucket, in seconds.
export const HR_SERIES_STEP_S = 5
// Run track (map and chart of the run page): width of one bucket, in seconds.
export const TRACK_STEP_S = 5

export const PROGRESS_RANGES = ['3m', '6m', '12m'] as const
export type ProgressRange = (typeof PROGRESS_RANGES)[number]
export const DEFAULT_PROGRESS_RANGE: ProgressRange = '12m'

// Minimum time in a zone for a bucket to report a pace for it.
export const MIN_ZONE_SAMPLE_S = 300
// How many exercises the strength dashboard can choose from (the dashboard shows the top 4 by default).
export const MAX_EXERCISES = 12
// How many earlier strength workouts an activity page looks back through to compare exercises.
export const STRENGTH_COMPARISON_HISTORY = 150

// Categories whose page shows a route map and a track chart, so their track is stored.
export const TRACK_CATEGORIES = ['run', 'ride'] as const

export const storesTrack = (category: string) =>
    TRACK_CATEGORIES.some((trackCategory) => trackCategory === category)

// Sport names (any case) that a GPX `<type>` or a stored `sport_type` uses for an outdoor ride.
export const RIDE_SPORT_NAMES = ['cycling', 'biking', 'ride', 'road_biking'] as const
