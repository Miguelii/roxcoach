import { describe, expect, it } from 'vitest'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import { pickNextEvent } from '@roxcoach/bff/modules/training/helpers/pick-next-race.helper'

const race = (overrides: Partial<RaceDTO>): RaceDTO => ({
    id: 'r1',
    name: 'Race',
    raceType: 'hyrox',
    raceDate: '2026-12-10',
    location: null,
    distanceM: null,
    hyroxDivision: null,
    targetTimeS: 4200,
    priority: 'B',
    status: 'upcoming',
    resultTimeS: null,
    notes: null,
    ...overrides,
})

const TODAY = '2026-12-01'

describe('pickNextEvent', () => {
    it('accepts upcoming hyrox, running with a distance, triathlon, duathlon and ironman races', () => {
        for (const raceType of ['hyrox', 'triathlon', 'duathlon', 'ironman'] as const)
            expect(pickNextEvent([race({ id: raceType, raceType })], TODAY)?.id).toBe(raceType)
        expect(
            pickNextEvent([race({ id: 'run', raceType: 'running', distanceM: 10_000 })], TODAY)?.id
        ).toBe('run')
    })

    it('ignores other, running without a distance and finished races', () => {
        expect(
            pickNextEvent(
                [
                    race({ raceType: 'running', distanceM: null }),
                    race({ raceType: 'other' }),
                    race({ raceType: 'ironman', status: 'completed' }),
                ],
                TODAY
            )
        ).toBeNull()
    })

    it('prefers priority over date, then the earliest date, then the name', () => {
        const picked = pickNextEvent(
            [
                race({
                    id: 'b-ironman',
                    raceType: 'ironman',
                    priority: 'B',
                    raceDate: '2026-12-20',
                }),
                race({ id: 'a-hyrox', raceType: 'hyrox', priority: 'A', raceDate: '2027-12-01' }),
            ],
            TODAY
        )
        expect(picked?.id).toBe('a-hyrox')

        const tie = pickNextEvent(
            [
                race({ id: 'late', raceType: 'ironman', priority: 'A', raceDate: '2027-06-01' }),
                race({
                    id: 'early-z',
                    raceType: 'duathlon',
                    priority: 'A',
                    raceDate: '2027-03-01',
                    name: 'Z',
                }),
                race({
                    id: 'early-a',
                    raceType: 'triathlon',
                    priority: 'A',
                    raceDate: '2027-03-01',
                    name: 'A',
                }),
            ],
            TODAY
        )
        expect(tie?.id).toBe('early-a')
    })

    it('ignores races dated before today and counts today as upcoming', () => {
        const picked = pickNextEvent(
            [
                race({ id: 'past-a', priority: 'A', raceDate: '2026-11-30' }),
                race({ id: 'today-c', priority: 'C', raceDate: TODAY }),
            ],
            TODAY
        )

        expect(picked?.id).toBe('today-c')
        expect(pickNextEvent([race({ raceDate: '2026-11-30' })], TODAY)).toBeNull()
    })
})
