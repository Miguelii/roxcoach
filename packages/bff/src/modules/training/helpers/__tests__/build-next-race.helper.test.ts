import { describe, expect, it } from 'vitest'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import { buildNextRace } from '@roxcoach/bff/modules/training/helpers/build-next-race.helper'

const TODAY = '2026-12-02'

const RACE: RaceDTO = {
    id: 'race-1',
    name: 'IRONMAN 70.3 Portugal',
    raceType: 'ironman',
    raceDate: '2027-03-21',
    location: 'Cascais',
    distanceM: null,
    hyroxDivision: null,
    targetTimeS: 21600,
    priority: 'A',
    status: 'upcoming',
    resultTimeS: null,
    notes: null,
}

const paceOf = (race: RaceDTO) => buildNextRace([race], TODAY)?.racePaceSPerKm

describe('buildNextRace', () => {
    it('carries the race with its days left', () => {
        expect(buildNextRace([RACE], TODAY)).toEqual({
            raceId: 'race-1',
            name: 'IRONMAN 70.3 Portugal',
            raceType: 'ironman',
            raceDate: '2027-03-21',
            daysLeft: 109,
            targetTimeS: 21600,
            priority: 'A',
            racePaceSPerKm: null,
        })
    })

    it('carries the pace of a running race and of a hyrox', () => {
        expect(paceOf({ ...RACE, raceType: 'running', distanceM: 10_000, targetTimeS: 2400 })).toBe(
            240
        )
        expect(paceOf({ ...RACE, raceType: 'hyrox', targetTimeS: 4200 })).toBeGreaterThan(0)
    })

    it('is null without an event', () => {
        expect(buildNextRace([], TODAY)).toBeNull()
        expect(buildNextRace([{ ...RACE, raceType: 'other' }], TODAY)).toBeNull()
    })
})
