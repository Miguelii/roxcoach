// Safety ceiling of Lyfta pages one sync run fetches (100 workouts per page), not a working limit.
export const MAX_PAGES_PER_SYNC = 200

// The first sync (and a very old checkpoint) reaches back this many UTC days, no further.
export const SYNC_HISTORY_DAYS = 360

// Size of one sync window in UTC calendar days, both ends included. Windows run oldest first.
export const SYNC_WINDOW_DAYS = 90

export const LYFTA_SYNC_TASK_ID = 'sync-lyfta-workouts'

export const LYFTA_WEIGHT_UNITS = '"kg", "lb" or "lbs" (any case)'
const WHOLE_NUMBER = 'a whole number >= 0, a string of digits, an empty string or null'
const WEIGHT = 'a number >= 0, a numeric string such as "15.000", an empty string or null'
const POSITIVE_ID = 'a positive whole number or a string of digits'

// What each validated Lyfta field must hold, reported next to the received value when it fails.
export const LYFTA_EXPECTED_VALUES = {
    status: 'true',
    total_pages: 'a whole number >= 0',
    current_page: 'a whole number >= 1',
    workouts: 'an array of workouts',
    id: POSITIVE_ID,
    title: 'a non-blank string',
    workout_perform_date: 'an ISO 8601 date with an offset, or "YYYY-MM-DD HH:mm:ss" read as UTC',
    workout_duration: '"HH:MM:SS", an empty string or null',
    weight_unit: `${LYFTA_WEIGHT_UNITS}, or null when the workout has no weights`,
    body_weight: WEIGHT,
    total_volume: WEIGHT,
    exercises: 'an array of exercises',
    exercise_id: POSITIVE_ID,
    excercise_name: 'a non-blank string',
    exercise_image:
        'null or an https URL under lyfta.app/images/exercises/ or apilyfta.com/static/GymvisualPNG/',
    sets: 'an array of sets',
    is_completed: 'a boolean',
    reps: WHOLE_NUMBER,
    weight: WEIGHT,
    rir: WHOLE_NUMBER,
}
