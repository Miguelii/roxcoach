import { describe, expect, it } from 'vitest'
import { buildPersonalBests } from '@roxcoach/bff/modules/training/helpers/build-personal-bests.helper'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import type { BestEffortActivity } from '@roxcoach/bff/modules/training/types/progress'

const TODAY = '2026-12-15'
const FROM = '2026-09-01'

const run = (
    activityId: string,
    localDate: string,
    efforts: BestEffortActivity['bestEfforts']['efforts'],
    distanceM: number | null = null
): BestEffortActivity => ({ activityId, localDate, distanceM, bestEfforts: { v: 1, efforts } })

const race = (overrides: Partial<RaceDTO>): RaceDTO => ({
    id: 'race-1',
    name: 'Race',
    raceType: 'running',
    raceDate: '2026-10-18',
    location: null,
    distanceM: 5000,
    hyroxDivision: null,
    targetTimeS: 1300,
    priority: 'A',
    status: 'completed',
    resultTimeS: 1290,
    notes: null,
    ...overrides,
})

const build = (input: { activities?: BestEffortActivity[]; races?: RaceDTO[] }) =>
    buildPersonalBests({
        sport: 'run',
        activities: [],
        races: [],
        today: TODAY,
        from: FROM,
        ...input,
    })

const at = (dto: ReturnType<typeof build>, id: string) =>
    dto.distances.find((distance) => distance.distance === id)

describe('buildPersonalBests', () => {
    it('always returns the four distances in catalog order, empty without data', () => {
        const dto = build({})

        expect(dto.from).toBe(FROM)
        expect(dto.to).toBe(TODAY)
        expect(dto.distances.map((d) => d.distance)).toEqual(['5k', '10k', 'half', 'marathon'])
        for (const distance of dto.distances) {
            expect(distance.best).toBeNull()
            expect(distance.goal).toBeNull()
            expect(distance.points).toEqual([])
        }
    })

    it('returns the four ride distances, with the best segment and no goal', () => {
        const dto = buildPersonalBests({
            sport: 'ride',
            activities: [
                run('b1', '2026-10-02', { '20k': { time_s: 2500, start_s: 0 } }, 25000),
                run('b2', '2026-11-02', { '20k': { time_s: 2400, start_s: 60 } }, 41000),
            ],
            races: [],
            today: TODAY,
            from: FROM,
        })

        expect(dto.distances.map(({ distance }) => distance)).toEqual(['20k', '40k', '60k', '90k'])
        expect(dto.distances[0]).toMatchObject({
            best: { timeS: 2400, date: '2026-11-02', kind: 'segment', activityId: 'b2' },
            goal: null,
        })
        expect(dto.distances[0]?.points.map(({ isNewBest }) => isNewBest)).toEqual([true, true])
        expect(dto.distances[1]?.best).toBeNull()
    })

    it('prefers the race over a slower segment and the earlier date on a tie', () => {
        const dto = build({
            activities: [run('a1', '2026-10-01', { '5k': { time_s: 1300, start_s: 0 } })],
            races: [race({})],
        })
        expect(at(dto, '5k')?.best).toEqual({
            timeS: 1290,
            date: '2026-10-18',
            kind: 'race',
            activityId: null,
        })

        const tie = build({
            activities: [
                run('b2', '2026-11-02', { '5k': { time_s: 1300, start_s: 0 } }),
                run('b1', '2026-10-02', { '5k': { time_s: 1300, start_s: 0 } }),
            ],
        })
        expect(at(tie, '5k')?.best?.activityId).toBe('b1')
    })

    it('counts races of 21000 and 21100 m as half marathons', () => {
        const dto = build({
            races: [
                race({ id: 'a', distanceM: 21000, resultTimeS: 6000 }),
                race({ id: 'b', distanceM: 21100, resultTimeS: 5900, raceDate: '2026-11-01' }),
            ],
        })
        expect(at(dto, 'half')?.points.map((p) => p.timeS)).toEqual([6000, 5900])
    })

    it('ignores races that are not results', () => {
        const dto = build({
            races: [
                race({ id: 'a', distanceM: 15000 }),
                race({ id: 'b', raceType: 'hyrox', distanceM: null }),
                race({ id: 'c', status: 'upcoming', resultTimeS: null }),
                race({ id: 'd', status: 'cancelled', resultTimeS: null }),
                race({ id: 'e', resultTimeS: null }),
                race({ id: 'f', raceDate: '2026-12-16' }),
            ],
        })
        for (const distance of dto.distances) expect(distance.best).toBeNull()
    })

    it('links the single run on the race date and drops only its own segment', () => {
        const dto = build({
            activities: [
                run(
                    'r1',
                    '2026-10-18',
                    { '5k': { time_s: 1200, start_s: 0 }, '10k': { time_s: 2600, start_s: 0 } },
                    5050
                ),
            ],
            races: [race({ distanceM: 5000, resultTimeS: 1290 })],
        })
        expect(at(dto, '5k')?.best).toEqual({
            timeS: 1290,
            date: '2026-10-18',
            kind: 'race',
            activityId: 'r1',
        })
        expect(at(dto, '5k')?.points).toHaveLength(1)
        expect(at(dto, '10k')?.best?.timeS).toBe(2600)
    })

    it('leaves the race unlinked with no run or two runs, and keeps the segments', () => {
        const efforts = { '5k': { time_s: 1200, start_s: 0 } }
        const none = build({
            activities: [run('r1', '2026-10-17', efforts, 5000)],
            races: [race({})],
        })
        expect(at(none, '5k')?.points.map((p) => p.activityId)).toEqual(['r1', null])

        const two = build({
            activities: [
                run('r1', '2026-10-18', efforts, 5000),
                run('r2', '2026-10-18', efforts, 5100),
            ],
            races: [race({})],
        })
        const points = at(two, '5k')?.points ?? []
        expect(points).toHaveLength(3)
        expect(points.find((p) => p.kind === 'race')?.activityId).toBeNull()
    })

    it('ignores a run on the date that is not within 5% of the distance', () => {
        const dto = build({
            activities: [run('r1', '2026-10-18', { '5k': { time_s: 1200, start_s: 0 } }, 5400)],
            races: [race({})],
        })
        expect(at(dto, '5k')?.best?.activityId).toBe('r1')
        expect(at(dto, '5k')?.points).toHaveLength(2)
    })

    it('matches a 21.4 km run to a half marathon race', () => {
        const dto = build({
            activities: [run('r1', '2026-10-18', { half: { time_s: 5000, start_s: 0 } }, 21400)],
            races: [race({ distanceM: 21097.5, resultTimeS: 5900 })],
        })
        expect(at(dto, 'half')?.best).toMatchObject({ timeS: 5900, activityId: 'r1' })
        expect(at(dto, 'half')?.points).toHaveLength(1)
    })

    it('uses the earliest upcoming race at the distance as goal, today included', () => {
        const dto = build({
            activities: [run('r1', '2026-10-01', { '5k': { time_s: 1338, start_s: 0 } })],
            races: [
                race({ id: 'late', status: 'upcoming', raceDate: '2027-03-01', targetTimeS: 1200 }),
                race({ id: 'today', status: 'upcoming', raceDate: TODAY, targetTimeS: 1290 }),
                race({ id: 'past', status: 'upcoming', raceDate: '2026-12-14', targetTimeS: 1000 }),
                race({
                    id: 'ten',
                    status: 'upcoming',
                    distanceM: 10000,
                    raceDate: '2026-12-16',
                    targetTimeS: 2500,
                }),
            ],
        })
        expect(at(dto, '5k')?.goal).toEqual({
            raceId: 'today',
            name: 'Race',
            raceDate: TODAY,
            targetTimeS: 1290,
            gapS: 48,
        })
        expect(at(dto, '10k')?.goal?.raceId).toBe('ten')
        expect(at(dto, '10k')?.goal?.gapS).toBeNull()
    })

    it('has a negative gap when the best beats the goal', () => {
        const dto = build({
            activities: [run('r1', '2026-10-01', { '5k': { time_s: 1280, start_s: 0 } })],
            races: [race({ status: 'upcoming', raceDate: '2027-01-01', targetTimeS: 1290 })],
        })
        expect(at(dto, '5k')?.goal?.gapS).toBe(-10)
    })

    it('marks new bests against everything before, including before the range', () => {
        const dto = build({
            activities: [
                run('a', '2026-08-01', { '5k': { time_s: 1400, start_s: 0 } }),
                run('b', '2026-10-01', { '5k': { time_s: 1410, start_s: 0 } }),
                run('c', '2026-11-01', { '5k': { time_s: 1380, start_s: 0 } }),
            ],
        })
        const five = at(dto, '5k')
        expect(five?.points.map((p) => p.isNewBest)).toEqual([false, true])
    })

    it('orders two results of one day by time so only the faster is a new best', () => {
        const dto = build({
            activities: [
                run('a', '2026-10-01', { '5k': { time_s: 1400, start_s: 0 } }),
                run('b', '2026-10-01', { '5k': { time_s: 1380, start_s: 0 } }),
            ],
        })
        expect(at(dto, '5k')?.points.map((p) => [p.timeS, p.isNewBest])).toEqual([
            [1380, true],
            [1400, false],
        ])
    })
})
