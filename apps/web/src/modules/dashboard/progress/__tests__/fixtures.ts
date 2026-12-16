import type {
    RunPeriodDTO,
    RunVolumeDTO,
    SportBucketDTO,
    SportProgressDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type RunCounts = readonly [runs: number, runsWithHeartRate: number]

const period = (from: string, to: string, counts: RunCounts): RunPeriodDTO => ({
    from,
    to,
    distanceKm: 0,
    movingTimeS: 0,
    sessions: counts[0],
    activeWeeks: 0,
    avgHrBpm: null,
    runsWithHeartRate: counts[1],
})

export const makeVolume = (recent: RunCounts, previous: RunCounts): RunVolumeDTO => ({
    recent: period('2026-11-16', '2026-12-13', recent),
    previous: period('2026-10-19', '2026-11-15', previous),
    historyStartsOn: null,
})

const rideWeek = (start: string, distanceKm: number, avgHrBpm: number | null): SportBucketDTO => ({
    start,
    distanceKm,
    movingTimeS: distanceKm * 180,
    sessions: distanceKm === 0 ? 0 : 2,
    avgHrBpm,
    fourWeekAverage: null,
})

export const makeRideProgress = (overrides: Partial<SportProgressDTO> = {}): SportProgressDTO => ({
    range: '12m',
    granularity: 'week',
    hasSessions: true,
    buckets: [
        rideWeek('2026-10-12', 40, 128),
        rideWeek('2026-10-19', 60, 132),
        rideWeek('2026-10-26', 0, null),
        rideWeek('2026-11-02', 71, 134),
        rideWeek('2026-11-09', 25, 130),
    ],
    volume: {
        recent: {
            from: '2026-10-12',
            to: '2026-11-08',
            distanceKm: 171,
            movingTimeS: 28_800,
            sessions: 6,
            activeWeeks: 3,
            avgHrBpm: 131,
        },
        previous: {
            from: '2026-09-14',
            to: '2026-10-11',
            distanceKm: 120,
            movingTimeS: 21_600,
            sessions: 4,
            activeWeeks: 4,
            avgHrBpm: 133,
        },
        historyStartsOn: null,
    },
    totals: { distanceKm: 196, movingTimeS: 33_300, sessions: 8 },
    ...overrides,
})
