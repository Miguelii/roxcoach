import { DEFAULT_RUN_TYPE_RULES } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { makeFakeDb } from '@roxcoach/bff/lib/fake-bd'
import type { ParsedLap } from '@roxcoach/bff/modules/training/types'
import type { AdaptedActivity, ZeppRunSummary } from '@roxcoach/bff/modules/zepp/types'

export const USER = 'user-zepp-1'

export const SUMMARY: ZeppRunSummary = {
    trackId: '1794943080',
    source: 'run.1.huami.com',
    sportType: 1,
    distanceM: 87,
    movingTimeS: 29,
    endTimeS: 1794943110,
    avgHrBpm: 150,
    maxHrBpm: 150,
    calories: null,
    sportTitle: null,
}

// 30 seconds at 3 m/s and 150 bpm.
export const ACTIVITY = (startedAt: string): AdaptedActivity => ({
    startedAt,
    sportType: 'running',
    category: 'run',
    name: 'Run',
    distanceM: 87,
    movingTimeS: 29,
    elapsedTimeS: 30,
    elevationGainM: null,
    avgHr: 150,
    maxHr: 150,
    avgSpeedMps: 3,
    calories: null,
    noteText: null,
    laps: [],
    samples: Array.from({ length: 30 }, (_, index) => ({
        t: Date.parse(startedAt) + index * 1000,
        hr: 150,
        distanceM: index * 3,
        speedMps: 3,
        position: { lat: 38.71 + index * 0.00001, lon: -9.13 },
    })),
})

export const LAP: ParsedLap = {
    lapIndex: 1,
    name: null,
    startedAt: '2026-11-17T19:18:00.000Z',
    elapsedTimeS: 30,
    movingTimeS: 29,
    distanceM: 87,
    avgHr: 150,
    avgSpeedMps: 3,
    calories: null,
}

export const LAP_ROW = {
    lap_index: 1,
    name: null,
    distance_m: 87,
    elapsed_time_s: 30,
    moving_time_s: 29,
    avg_hr: 150,
    avg_speed_mps: 3,
    station: null,
    user_id: USER,
    activity_id: 'activity-1',
}

export const context = (
    supabase: ReturnType<typeof makeFakeDb>['supabase'],
    timeZone: string,
    runTypeRules = DEFAULT_RUN_TYPE_RULES
) => ({
    supabase,
    timeZone,
    runTypeRules,
})
