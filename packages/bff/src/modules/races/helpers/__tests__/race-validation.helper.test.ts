import { describe, expect, it } from 'vitest'
import {
    validateRace,
    validateResultTime,
} from '@roxcoach/bff/modules/races/helpers/race-validation.helper'
import type { RaceContext } from '@roxcoach/bff/modules/races/helpers/race-validation.helper'
import type { RaceInput } from '@roxcoach/bff/modules/races/types'

const TODAY = '2026-11-20'

const RUNNING: RaceInput = {
    name: 'Sao Silvestre',
    raceType: 'running',
    raceDate: '2026-12-31',
    location: null,
    distanceM: 10000,
    hyroxDivision: null,
    targetTimeS: 2399,
    priority: 'A',
    notes: null,
    resultTimeS: null,
}
const HYROX: RaceInput = {
    ...RUNNING,
    name: 'Hyrox Lisbon',
    raceType: 'hyrox',
    distanceM: null,
    hyroxDivision: 'open_men',
    targetTimeS: 4200,
}

const CREATE = { kind: 'create' } as const

const check = (input: Partial<RaceInput>, base = RUNNING, context: RaceContext = CREATE) =>
    validateRace({ ...base, ...input }, TODAY, context)

describe('validateRace', () => {
    it('accepts valid running, hyrox and other races', () => {
        expect(check({})).toEqual({ ok: true })
        expect(check({}, HYROX)).toEqual({ ok: true })
        expect(check({ raceType: 'other', distanceM: null })).toEqual({ ok: true })
    })

    it('checks the name length after trimming', () => {
        expect(check({ name: '   ' })).toMatchObject({ ok: false, field: 'name' })
        expect(check({ name: 'a'.repeat(81) })).toMatchObject({ ok: false, field: 'name' })
        expect(check({ name: ` ${'a'.repeat(80)} ` })).toEqual({ ok: true })
    })

    it('requires a result for a race dated today or earlier on create', () => {
        expect(check({ raceDate: TODAY, resultTimeS: 1338 })).toEqual({ ok: true })
        expect(check({ raceDate: '2026-01-01', resultTimeS: 1338 })).toEqual({ ok: true })
        expect(check({ raceDate: TODAY })).toEqual({
            ok: false,
            field: 'resultTimeS',
            message: 'Enter the result time of a race that already took place',
        })
        expect(check({ raceDate: '2026-11-21' })).toEqual({ ok: true })
    })

    it('rejects a result on a future race', () => {
        expect(check({ raceDate: '2026-11-21', resultTimeS: 1338 })).toEqual({
            ok: false,
            field: 'resultTimeS',
            message: 'A future race has no result yet',
        })
    })

    it('bounds the result at 1 and 86400 whole seconds', () => {
        expect(check({ raceDate: TODAY, resultTimeS: 0 })).toMatchObject({
            ok: false,
            field: 'resultTimeS',
        })
        expect(check({ raceDate: TODAY, resultTimeS: 86401 })).toMatchObject({ ok: false })
    })

    it('never accepts an invalid date', () => {
        expect(check({ raceDate: '2026-02-30', resultTimeS: 1338 })).toMatchObject({
            ok: false,
            field: 'raceDate',
        })
        expect(check({ raceDate: 'tomorrow' })).toMatchObject({ ok: false, field: 'raceDate' })
    })

    it('keeps an upcoming race with an unchanged past date and no result valid on edit', () => {
        const edit: RaceContext = { kind: 'edit', status: 'upcoming', originalDate: '2026-01-01' }
        expect(check({ raceDate: '2026-01-01' }, RUNNING, edit)).toEqual({ ok: true })
        expect(check({ raceDate: '2026-01-02' }, RUNNING, edit)).toMatchObject({
            ok: false,
            field: 'raceDate',
        })
        expect(check({ raceDate: '2026-01-01', resultTimeS: 1338 }, RUNNING, edit)).toMatchObject({
            ok: false,
            field: 'resultTimeS',
        })
    })

    it('treats a cancelled race like an upcoming one on edit', () => {
        const edit: RaceContext = { kind: 'edit', status: 'cancelled', originalDate: '2026-01-01' }
        expect(check({ raceDate: '2026-01-01' }, RUNNING, edit)).toEqual({ ok: true })
        expect(check({ raceDate: '2026-01-01', resultTimeS: 1338 }, RUNNING, edit)).toMatchObject({
            ok: false,
            field: 'resultTimeS',
        })
    })

    it('needs a result and a date of today or earlier for a completed race on edit', () => {
        const edit: RaceContext = { kind: 'edit', status: 'completed', originalDate: '2026-01-01' }
        expect(check({ raceDate: '2026-01-05', resultTimeS: 1338 }, RUNNING, edit)).toEqual({
            ok: true,
        })
        expect(check({ raceDate: TODAY, resultTimeS: 1338 }, RUNNING, edit)).toEqual({ ok: true })
        expect(check({ raceDate: '2026-01-05' }, RUNNING, edit)).toMatchObject({
            ok: false,
            field: 'resultTimeS',
        })
        expect(check({ raceDate: '2026-11-21', resultTimeS: 1338 }, RUNNING, edit)).toEqual({
            ok: false,
            field: 'raceDate',
            message: 'Date must be today or earlier',
        })
    })

    it('bounds the running distance at 400 and 200000 m and requires it', () => {
        expect(check({ distanceM: 399 })).toMatchObject({ ok: false, field: 'distanceM' })
        expect(check({ distanceM: 400 })).toEqual({ ok: true })
        expect(check({ distanceM: 200000 })).toEqual({ ok: true })
        expect(check({ distanceM: 200001 })).toMatchObject({ ok: false, field: 'distanceM' })
        expect(check({ distanceM: null })).toMatchObject({ ok: false, field: 'distanceM' })
    })

    it('requires a known division and no distance for hyrox', () => {
        expect(check({ distanceM: 1000 }, HYROX)).toMatchObject({ ok: false, field: 'distanceM' })
        expect(check({ hyroxDivision: null }, HYROX)).toMatchObject({
            ok: false,
            field: 'hyroxDivision',
        })
    })

    it('rejects a division on a race that is not hyrox', () => {
        expect(check({ hyroxDivision: 'open_men' })).toMatchObject({
            ok: false,
            field: 'hyroxDivision',
        })
        expect(
            check({ raceType: 'other', distanceM: null, hyroxDivision: 'open_men' })
        ).toMatchObject({ ok: false, field: 'hyroxDivision' })
    })

    it('accepts triathlon, duathlon and ironman races without a distance or division', () => {
        for (const raceType of ['triathlon', 'duathlon', 'ironman'] as const)
            expect(check({ raceType, distanceM: null, hyroxDivision: null })).toEqual({ ok: true })
    })

    it('rejects a distance or a division on a multisport race', () => {
        expect(check({ raceType: 'ironman', distanceM: 113000 })).toMatchObject({
            ok: false,
            field: 'distanceM',
        })
        expect(
            check({ raceType: 'triathlon', distanceM: null, hyroxDivision: 'open_men' })
        ).toMatchObject({ ok: false, field: 'hyroxDivision' })
    })

    it('rejects a distance on an other race', () => {
        expect(check({ raceType: 'other', distanceM: 5000 })).toMatchObject({
            ok: false,
            field: 'distanceM',
        })
    })

    it('bounds the target time at 60 and 86400 s', () => {
        expect(check({ targetTimeS: 59 })).toMatchObject({ ok: false, field: 'targetTimeS' })
        expect(check({ targetTimeS: 60 })).toEqual({ ok: true })
        expect(check({ targetTimeS: 86400 })).toEqual({ ok: true })
        expect(check({ targetTimeS: 86401 })).toMatchObject({ ok: false, field: 'targetTimeS' })
        expect(check({ targetTimeS: 90.5 })).toMatchObject({ ok: false, field: 'targetTimeS' })
    })

    it('limits location to 80 and notes to 500 characters', () => {
        expect(check({ location: 'a'.repeat(81) })).toMatchObject({ ok: false, field: 'location' })
        expect(check({ location: 'a'.repeat(80) })).toEqual({ ok: true })
        expect(check({ notes: 'a'.repeat(501) })).toMatchObject({ ok: false, field: 'notes' })
        expect(check({ notes: 'a'.repeat(500) })).toEqual({ ok: true })
    })
})

describe('validateResultTime', () => {
    it('accepts 1 to 86400 whole seconds', () => {
        expect(validateResultTime(1)).toEqual({ ok: true })
        expect(validateResultTime(86400)).toEqual({ ok: true })
        expect(validateResultTime(0)).toMatchObject({ ok: false, field: 'resultTimeS' })
        expect(validateResultTime(86401)).toMatchObject({ ok: false })
        expect(validateResultTime(5.5)).toMatchObject({ ok: false })
    })
})
