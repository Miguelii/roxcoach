import { describe, expect, it } from 'vitest'
import { buildSportProgress } from '@roxcoach/bff/modules/training/helpers/build-sport-progress.helper'

const ride = (
    localDate: string,
    distanceM: number | null,
    movingTimeS: number | null,
    avgHr: number | null = null
) => ({ localDate, distanceM, movingTimeS, avgHr })

const base = {
    activities: [],
    today: '2026-12-16',
    range: '3m' as const,
    firstActivityDate: '2026-01-01',
}

describe('buildSportProgress', () => {
    it('creates every week of the range, empty ones at zero', () => {
        const dto = buildSportProgress(base)

        expect(dto).toMatchObject({ range: '3m', granularity: 'week' })
        expect(dto.buckets).toHaveLength(13)
        expect(dto.buckets[0]).toEqual({
            start: '2026-09-21',
            distanceKm: 0,
            movingTimeS: 0,
            sessions: 0,
            avgHrBpm: null,
            fourWeekAverage: { distanceKm: 0, movingTimeS: 0, sessions: 0 },
        })
        expect(dto.totals).toEqual({ distanceKm: 0, movingTimeS: 0, sessions: 0 })
    })

    it('adds up each week and the range, with the heart rate weighted by moving time', () => {
        const dto = buildSportProgress({
            ...base,
            activities: [
                ride('2026-12-06', 30_000, 5400),
                ride('2026-12-07', 20_000, 3600, 120),
                ride('2026-12-13', 60_000, 10_800, 140),
            ],
        })

        expect(dto.buckets.at(-2)).toMatchObject({
            start: '2026-12-07',
            distanceKm: 80,
            movingTimeS: 14_400,
            sessions: 2,
            avgHrBpm: 135,
        })
        expect(dto.totals).toEqual({ distanceKm: 110, movingTimeS: 19_800, sessions: 3 })
    })

    it('leaves out an activity without distance or moving time', () => {
        const dto = buildSportProgress({
            ...base,
            activities: [
                ride('2026-12-07', null, 3600, 150),
                ride('2026-12-08', 0, 3600, 150),
                ride('2026-12-09', 20_000, null, 150),
            ],
        })

        expect(dto.totals.sessions).toBe(0)
        expect(dto.buckets.at(-2)?.avgHrBpm).toBeNull()
    })

    it('reads the weeks before the range for the average only', () => {
        const dto = buildSportProgress({
            ...base,
            activities: [
                ride('2026-08-31', 40_000, 7200),
                ride('2026-09-07', 40_000, 7200),
                ride('2026-09-14', 40_000, 7200),
            ],
        })

        expect(dto.buckets[0]?.fourWeekAverage).toEqual({
            distanceKm: 30,
            movingTimeS: 5400,
            sessions: 0.75,
        })
        expect(dto.totals.sessions).toBe(0)
    })

    it('gives the four weeks and the four before, whatever the range', () => {
        const activities = [ride('2026-10-20', 30_000, 5400), ride('2026-12-08', 40_000, 7200)]
        const short = buildSportProgress({ ...base, activities }).volume

        expect(short.recent).toMatchObject({ distanceKm: 40, sessions: 1, activeWeeks: 1 })
        expect(short.previous).toMatchObject({ distanceKm: 30, sessions: 1, activeWeeks: 1 })
        expect(buildSportProgress({ ...base, activities, range: '12m' }).volume).toEqual(short)
    })

    it('tells an athlete with older activities from one with none', () => {
        expect(buildSportProgress(base).hasSessions).toBe(true)
        expect(buildSportProgress({ ...base, firstActivityDate: null }).hasSessions).toBe(false)
    })
})
