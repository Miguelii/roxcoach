import { describe, expect, it } from 'vitest'
import type { HrZoneBounds } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { buildRunProgress } from '@roxcoach/bff/modules/training/helpers/build-run-progress.helper'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'

const BOUNDS: HrZoneBounds[] = [
    { zone: 1, fromBpm: 0, toBpm: 119 },
    { zone: 2, fromBpm: 120, toBpm: 139 },
    { zone: 3, fromBpm: 140, toBpm: 159 },
    { zone: 4, fromBpm: 160, toBpm: 179 },
    { zone: 5, fromBpm: 180, toBpm: null },
]

const TODAY = '2026-11-20'

const run = (
    localDate: string,
    distanceM: number | null,
    movingTimeS: number | null,
    bins: [number, number, number][] | null = null,
    avgHr: number | null = null
) => ({
    localDate,
    distanceM,
    movingTimeS,
    avgHr,
    hrHistogram: bins === null ? null : { v: 1 as const, bins },
    runType: null,
})

const base = {
    today: TODAY,
    range: '3m' as const,
    zoneBounds: BOUNDS,
    heartRates: { maxHr: 190, restingHr: 50 },
    goalRace: null,
    firstRunDate: '2025-01-01',
}

const goalRace: RaceDTO = {
    id: 'g',
    name: 'City 10K',
    raceType: 'running',
    raceDate: '2026-12-20',
    location: null,
    distanceM: 10_000,
    targetTimeS: 3000,
    priority: 'A',
    status: 'upcoming',
    resultTimeS: null,
    notes: null,
}

describe('buildRunProgress buckets', () => {
    it('creates every bucket, empty ones with null pace', () => {
        const dto = buildRunProgress({ ...base, runs: [] })
        expect(dto.buckets).toHaveLength(13)
        expect(dto.buckets[0]).toMatchObject({ paceSecPerKm: null, distanceKm: 0, sessions: 0 })
        expect(dto.buckets[0]?.zones).toHaveLength(5)
        expect(dto.kpis).toMatchObject({ avgPaceSecPerKm: null, runs: 0, recentPaceSecPerKm: null })
    })

    it('computes pace as moving time over distance and shares same-date buckets', () => {
        const dto = buildRunProgress({
            ...base,
            runs: [run('2026-11-16', 5000, 1500), run('2026-11-16', 5000, 1600)],
        })
        const last = dto.buckets.at(-1)
        expect(last?.paceSecPerKm).toBe(310)
        expect(last?.distanceKm).toBe(10)
        expect(last?.movingTimeS).toBe(3100)
        expect(last?.sessions).toBe(2)
    })

    it('leaves out zero distance or null moving time without dividing by zero', () => {
        const dto = buildRunProgress({
            ...base,
            runs: [
                run('2026-11-16', 0, 600),
                run('2026-11-16', 5000, null),
                run('2026-11-17', 5000, 1500),
            ],
        })
        const last = dto.buckets.at(-1)
        expect(last?.sessions).toBe(1)
        expect(last?.paceSecPerKm).toBe(300)
    })

    it('puts Sunday and Monday runs in different buckets', () => {
        const dto = buildRunProgress({
            ...base,
            runs: [run('2026-11-15', 1000, 300), run('2026-11-16', 1000, 360)],
        })
        expect(dto.buckets.at(-2)?.paceSecPerKm).toBe(300)
        expect(dto.buckets.at(-1)?.paceSecPerKm).toBe(360)
    })

    it('uses 52 weekly buckets for 12m', () => {
        const dto = buildRunProgress({
            ...base,
            range: '12m',
            runs: [run('2026-11-02', 1000, 300)],
        })
        expect(dto.granularity).toBe('week')
        expect(dto.buckets).toHaveLength(52)
        expect(dto.buckets.at(-1)?.start).toBe('2026-11-16')
    })
})

describe('buildRunProgress volume', () => {
    it('reads the weeks before the range for the average only', () => {
        const dto = buildRunProgress({
            ...base,
            today: '2026-12-16',
            runs: [
                run('2026-08-31', 20_000, 6000),
                run('2026-09-07', 20_000, 6000),
                run('2026-09-14', 20_000, 6000),
            ],
        })

        expect(dto.buckets).toHaveLength(13)
        expect(dto.buckets[0]).toMatchObject({ start: '2026-09-21', distanceKm: 0 })
        expect(dto.buckets[0]?.fourWeekAverage?.distanceKm).toBe(15)
        expect(dto.kpis.runs).toBe(0)
    })

    it('gives the same periods for every range', () => {
        const runs = [run('2026-10-20', 8000, 2400), run('2026-11-10', 10_000, 3000)]
        const [short, middle, long] = (['3m', '6m', '12m'] as const).map(
            (range) => buildRunProgress({ ...base, range, runs }).volume
        )

        expect(short?.recent.sessions).toBe(2)
        expect(middle).toEqual(short)
        expect(long).toEqual(short)
    })

    it('counts the runs with heart rate data among the runs of each period', () => {
        const withHeartRate = (localDate: string) => run(localDate, 5000, 1500, [[150, 600, 2000]])
        const { volume } = buildRunProgress({
            ...base,
            today: '2026-12-16',
            runs: [
                withHeartRate('2026-10-18'),
                withHeartRate('2026-10-19'),
                withHeartRate('2026-11-15'),
                withHeartRate('2026-11-16'),
                run('2026-11-20', 5000, 1500),
                run('2026-11-21', 5000, 1500, []),
                run('2026-11-22', null, 1500, [[150, 600, 2000]]),
                withHeartRate('2026-12-13'),
                withHeartRate('2026-12-14'),
            ],
        })

        expect(volume.recent).toMatchObject({ sessions: 4, runsWithHeartRate: 2 })
        expect(volume.previous).toMatchObject({ sessions: 2, runsWithHeartRate: 2 })
    })
})

describe('buildRunProgress history', () => {
    it('tells an athlete with older runs from one with none', () => {
        expect(buildRunProgress({ ...base, runs: [] }).hasSessions).toBe(true)
        expect(buildRunProgress({ ...base, runs: [], firstRunDate: null }).hasSessions).toBe(false)
    })
})

describe('buildRunProgress zones', () => {
    it('reports a pace only for zones with at least 300 s, minutes always', () => {
        const dto = buildRunProgress({
            ...base,
            runs: [
                run('2026-11-16', 1500, 520, [
                    [130, 400, 1200],
                    [150, 120, 300],
                ]),
            ],
        })
        const zones = dto.buckets.at(-1)?.zones
        expect(zones?.[1]?.paceSecPerKm).toBeCloseTo(333.33, 1)
        expect(zones?.[1]?.minutes).toBeCloseTo(6.67, 1)
        expect(zones?.[2]).toEqual({ zone: 3, paceSecPerKm: null, minutes: 2 })
        expect(dto.hasZoneData).toBe(true)
    })

    it('gives no zone data without bounds', () => {
        const dto = buildRunProgress({
            ...base,
            zoneBounds: null,
            runs: [run('2026-11-16', 1500, 520, [[130, 400, 1200]])],
        })
        expect(dto.hasZoneData).toBe(false)
        expect(dto.buckets.every((b) => b.zones.every((z) => z.paceSecPerKm === null))).toBe(true)
    })

    it('counts a null histogram only in pace and survives zero-distance histograms', () => {
        const dto = buildRunProgress({
            ...base,
            runs: [run('2026-11-16', 1000, 300), run('2026-11-16', 0, 300, [[130, 400, 0]])],
        })
        expect(dto.hasZoneData).toBe(false)
        expect(dto.buckets.at(-1)?.paceSecPerKm).toBe(300)
    })
})

describe('buildRunProgress zone comparison', () => {
    it('compares the same periods for every range', () => {
        const runs = [run('2026-11-10', 5000, 1500, [[130, 1200, 4000]])]
        const of = (range: '3m' | '6m' | '12m') =>
            buildRunProgress({ ...base, range, runs }).zoneComparison

        expect(of('3m')?.recent).toEqual({ from: '2026-10-19', to: '2026-11-15' })
        expect(of('6m')).toEqual(of('3m'))
        expect(of('12m')).toEqual(of('3m'))
    })

    it('keeps distance and pace without zones', () => {
        const dto = buildRunProgress({
            ...base,
            zoneBounds: null,
            heartRates: { maxHr: null, restingHr: null },
            runs: [run('2026-11-16', 5000, 1500)],
        })

        expect(dto.zoneComparison).toBeNull()
        expect(dto.kpis).toMatchObject({ avgPaceSecPerKm: 300, distanceKm: 5 })
    })
})

describe('buildRunProgress kpis and goal', () => {
    it('aggregates the range and uses the last bucket with data as recent pace', () => {
        const dto = buildRunProgress({
            ...base,
            goalRace,
            runs: [run('2026-10-05', 10_000, 3300), run('2026-11-02', 5000, 1500)],
        })
        expect(dto.kpis.runs).toBe(2)
        expect(dto.kpis.distanceKm).toBe(15)
        expect(dto.kpis.avgPaceSecPerKm).toBe(320)
        expect(dto.kpis.recentPaceSecPerKm).toBe(300)
        expect(dto.goal).toEqual({
            raceId: 'g',
            name: 'City 10K',
            raceDate: '2026-12-20',
            daysLeft: 30,
            distanceM: 10_000,
            targetTimeS: 3000,
            paceSecPerKm: 300,
        })
    })

    it('clamps daysLeft at zero', () => {
        const dto = buildRunProgress({
            ...base,
            runs: [],
            goalRace: { ...goalRace, raceDate: '2026-11-01' },
        })
        expect(dto.goal?.daysLeft).toBe(0)
    })
})

describe('buildRunProgress heart rate', () => {
    it('averages the heart rate of the bucket weighted by moving time', () => {
        const dto = buildRunProgress({
            ...base,
            runs: [
                run('2026-11-16', 5000, 1500, null, 150),
                run('2026-11-17', 10_000, 3000, null, 160),
            ],
        })

        // (150 * 1500 + 160 * 3000) / 4500
        expect(dto.buckets.at(-1)?.avgHrBpm).toBe(157)
    })

    it('has no average without a heart rate and ignores runs that are left out of the pace', () => {
        const dto = buildRunProgress({
            ...base,
            runs: [run('2026-11-16', 5000, 1500), run('2026-11-17', 0, 600, null, 170)],
        })

        expect(dto.buckets.at(-1)?.avgHrBpm).toBeNull()
        expect(dto.buckets[0]?.avgHrBpm).toBeNull()
    })
})

describe('buildRunProgress intensity', () => {
    it('has one entry per complete week of the range, and none without zones', () => {
        expect(buildRunProgress({ ...base, runs: [] }).intensity?.weeks).toHaveLength(12)
        expect(buildRunProgress({ ...base, runs: [], zoneBounds: null }).intensity).toBeNull()
    })
})
