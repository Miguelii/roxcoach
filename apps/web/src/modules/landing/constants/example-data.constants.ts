export type Sport = 'run' | 'ride' | 'strength' | 'race'

type CalendarDay = { day: number; sport?: Sport; label?: string }

export const WEEK_STATS = [
    { label: 'Time', value: '6:45', unit: 'h' },
    { label: 'Sessions', value: '6', unit: '' },
    { label: 'Run', value: '32.4', unit: 'km' },
    { label: 'Ride', value: '84.0', unit: 'km' },
]

export const WEEKLY_GOALS = [
    { label: 'Run distance', progress: '32.4 of 40 km', percent: 81 },
    { label: 'Long runs', progress: '1 of 1', percent: 100 },
    { label: 'Strength sessions', progress: '2 of 3', percent: 67 },
]

export const WEEKLY_RUN_KM = [
    { week: '1', km: 24 },
    { week: '2', km: 28 },
    { week: '3', km: 19 },
    { week: '4', km: 30 },
    { week: '5', km: 33 },
    { week: '6', km: 27 },
    { week: '7', km: 36 },
    { week: '8', km: 32 },
]

export const CALENDAR_DAYS: CalendarDay[] = [
    { day: 1, sport: 'run', label: 'Easy run' },
    { day: 2, sport: 'strength', label: 'Upper body' },
    { day: 3 },
    { day: 4, sport: 'run', label: 'Tempo run' },
    { day: 5, sport: 'strength', label: 'Legs' },
    { day: 6, sport: 'ride', label: 'Long ride' },
    { day: 7 },
    { day: 8, sport: 'run', label: 'Easy run' },
    { day: 9, sport: 'strength', label: 'Upper body' },
    { day: 10, sport: 'ride', label: 'Easy ride' },
    { day: 11 },
    { day: 12, sport: 'strength', label: 'Legs' },
    { day: 13, sport: 'run', label: 'Long run' },
    { day: 14 },
    { day: 15, sport: 'run', label: 'Easy run' },
    { day: 16, sport: 'strength', label: 'Full body' },
    { day: 17 },
    { day: 18, sport: 'run', label: 'Tempo run' },
    { day: 19, sport: 'ride', label: 'Easy ride' },
    { day: 20, sport: 'run', label: 'Long run' },
    { day: 21 },
    { day: 22, sport: 'run', label: 'Easy run' },
    { day: 23, sport: 'strength', label: 'Full body' },
    { day: 24 },
    { day: 25, sport: 'run', label: 'Short run' },
    { day: 26 },
    { day: 27, sport: 'race', label: 'Autumn 10K' },
    { day: 28 },
]

export const RUN_COMPARISON = [
    { label: 'Distance', first: '10.0 km', second: '10.0 km' },
    { label: 'Time', first: '52:00', second: '49:40' },
    { label: 'Pace', first: '5:12 /km', second: '4:58 /km' },
    { label: 'Average heart rate', first: '156 bpm', second: '151 bpm' },
]
