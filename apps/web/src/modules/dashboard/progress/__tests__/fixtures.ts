import type { RunVolumeDTO, RunPeriodDTO } from '@roxcoach/bff/modules/training/types/progress'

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
