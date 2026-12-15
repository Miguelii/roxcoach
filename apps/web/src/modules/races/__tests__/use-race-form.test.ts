import { describe, expect, it } from 'vitest'
import {
    createRaceSchema,
    emptyRaceFormValues,
    needsResult,
    raceToFormValues,
    toRaceInput,
    type RaceFormValues,
} from '@/modules/races/use-race-form'
import { DONE_RACE, HYROX_RACE, RUN_RACE, TODAY } from '@/modules/races/__tests__/fixtures'

const schema = createRaceSchema(TODAY)

const HYROX_VALUES: RaceFormValues = {
    ...emptyRaceFormValues('open_men'),
    name: 'Hyrox Lisbon',
    raceDate: '2026-11-21',
    targetTime: '1:10:00',
}
const RUN_VALUES: RaceFormValues = {
    ...HYROX_VALUES,
    raceType: 'running',
    hyroxDivision: '',
    distanceKm: '10',
    targetTime: '39:59',
}

const firstError = (values: Partial<RaceFormValues>, base = HYROX_VALUES) => {
    const result = schema.safeParse({ ...base, ...values })
    return result.success ? null : result.error.issues[0]
}

describe('race form schema', () => {
    it('accepts valid hyrox and running values', () => {
        expect(schema.safeParse(HYROX_VALUES).success).toBe(true)
        expect(schema.safeParse(RUN_VALUES).success).toBe(true)
    })

    it('checks the name at its boundaries', () => {
        expect(firstError({ name: '   ' })?.path).toEqual(['name'])
        expect(firstError({ name: 'a'.repeat(81) })?.path).toEqual(['name'])
        expect(firstError({ name: 'a'.repeat(80) })).toBeNull()
    })

    it('requires a valid date', () => {
        expect(firstError({ raceDate: '' })?.path).toEqual(['raceDate'])
        expect(firstError({ raceDate: '2026-11-21' })).toBeNull()
    })

    it('requires a result for a new race dated today or earlier', () => {
        const path = ['resultTime']
        expect(firstError({ raceDate: TODAY })?.path).toEqual(path)
        expect(firstError({ raceDate: '2026-11-01', resultTime: 'fast' })?.path).toEqual(path)
        expect(firstError({ raceDate: '2026-11-01', resultTime: '0:00' })?.path).toEqual(path)
        expect(firstError({ raceDate: '2026-11-01', resultTime: '24:00:01' })?.path).toEqual(path)
        expect(firstError({ raceDate: '2026-11-01', resultTime: '1:12:30' })).toBeNull()
        expect(firstError({ raceDate: TODAY, resultTime: '39:59' })).toBeNull()
    })

    it('ignores a result typed for a future date', () => {
        expect(firstError({ resultTime: 'fast' })).toBeNull()
    })

    it('allows an unchanged past date for an upcoming race only in edit mode, with no result', () => {
        const edit = createRaceSchema(TODAY, { date: '2026-11-01', status: 'upcoming' })
        const past = { ...HYROX_VALUES, raceDate: '2026-11-01' }
        expect(edit.safeParse(past).success).toBe(true)
        const changed = edit.safeParse({ ...past, raceDate: '2026-11-02' })
        expect(changed.success).toBe(false)
        const today = edit.safeParse({ ...past, raceDate: TODAY })
        expect(today.success).toBe(false)
    })

    it('requires a result and a date of today or earlier when editing a completed race', () => {
        const edit = createRaceSchema(TODAY, { date: '2026-05-01', status: 'completed' })
        const done = { ...RUN_VALUES, raceDate: '2026-05-01', resultTime: '41:42' }
        expect(edit.safeParse(done).success).toBe(true)
        expect(edit.safeParse({ ...done, raceDate: TODAY }).success).toBe(true)
        const empty = edit.safeParse({ ...done, resultTime: '' })
        expect(empty.success ? null : empty.error.issues[0]?.path).toEqual(['resultTime'])
        const future = edit.safeParse({ ...done, raceDate: '2026-11-21' })
        expect(future.success ? null : future.error.issues[0]).toMatchObject({
            path: ['raceDate'],
            message: 'The date must be today or earlier',
        })
    })

    it('words the result error', () => {
        expect(firstError({ raceDate: TODAY })?.message).toBe(
            'Enter your time such as 1:12:30 (up to 24 hours)'
        )
    })

    it('requires a distance for running, bounded 0.4 to 200 km', () => {
        const path = ['distanceKm']
        expect(firstError({ distanceKm: '' }, RUN_VALUES)?.path).toEqual(path)
        expect(firstError({ distanceKm: 'ten' }, RUN_VALUES)?.path).toEqual(path)
        expect(firstError({ distanceKm: '0.39' }, RUN_VALUES)?.path).toEqual(path)
        expect(firstError({ distanceKm: '0x10' }, RUN_VALUES)?.path).toEqual(path)
        expect(firstError({ distanceKm: '1e1' }, RUN_VALUES)?.path).toEqual(path)
        expect(firstError({ distanceKm: '10.5' }, RUN_VALUES)).toBeNull()
        expect(firstError({ distanceKm: '0.4' }, RUN_VALUES)).toBeNull()
        expect(firstError({ distanceKm: '200' }, RUN_VALUES)).toBeNull()
        expect(firstError({ distanceKm: '200.1' }, RUN_VALUES)?.path).toEqual(path)
    })

    it('ignores the distance for hyrox and requires a division', () => {
        expect(firstError({ distanceKm: '' })).toBeNull()
        expect(firstError({ hyroxDivision: '' })?.path).toEqual(['hyroxDivision'])
    })

    it('does not require a division for running or other races', () => {
        expect(firstError({ hyroxDivision: '' }, RUN_VALUES)).toBeNull()
        expect(firstError({ raceType: 'other', hyroxDivision: '' })).toBeNull()
        expect(firstError({ raceType: 'triathlon', hyroxDivision: '' })).toBeNull()
    })

    it('rejects invalid goal times and checks the 1 minute to 24 hour range', () => {
        const path = ['targetTime']
        expect(firstError({ targetTime: '' })?.path).toEqual(path)
        expect(firstError({ targetTime: 'fast' })?.path).toEqual(path)
        expect(firstError({ targetTime: '1:75:00' })?.path).toEqual(path)
        expect(firstError({ targetTime: '0:59' })?.path).toEqual(path)
        expect(firstError({ targetTime: '1:00' })).toBeNull()
        expect(firstError({ targetTime: '24:00:00' })).toBeNull()
        expect(firstError({ targetTime: '24:00:01' })?.path).toEqual(path)
    })

    it('limits location to 80 and notes to 500 characters', () => {
        expect(firstError({ location: 'a'.repeat(81) })?.path).toEqual(['location'])
        expect(firstError({ location: 'a'.repeat(80) })).toBeNull()
        expect(firstError({ notes: 'a'.repeat(501) })?.path).toEqual(['notes'])
        expect(firstError({ notes: 'a'.repeat(500) })).toBeNull()
    })
})

describe('needsResult', () => {
    it('needs a result for a new race dated today or earlier only', () => {
        expect(needsResult(TODAY, TODAY)).toBe(true)
        expect(needsResult('2026-01-01', TODAY)).toBe(true)
        expect(needsResult('2026-11-21', TODAY)).toBe(false)
        expect(needsResult('', TODAY)).toBe(false)
    })

    it('always needs a result for a completed race and never for another saved one', () => {
        expect(needsResult('2026-11-21', TODAY, { date: '2026-05-01', status: 'completed' })).toBe(
            true
        )
        expect(needsResult('2026-01-01', TODAY, { date: '2026-01-01', status: 'upcoming' })).toBe(
            false
        )
        expect(needsResult('2026-01-01', TODAY, { date: '2026-01-01', status: 'cancelled' })).toBe(
            false
        )
    })
})

describe('toRaceInput', () => {
    it('converts hyrox values: no distance, division kept, blanks become null', () => {
        expect(toRaceInput({ ...HYROX_VALUES, distanceKm: '5', location: ' ' }, TODAY)).toEqual({
            name: 'Hyrox Lisbon',
            raceType: 'hyrox',
            raceDate: '2026-11-21',
            location: null,
            distanceM: null,
            hyroxDivision: 'open_men',
            targetTimeS: 4200,
            priority: 'A',
            notes: null,
            resultTimeS: null,
        })
    })

    it('converts running values: km to meters, no division, goal 39:59', () => {
        const input = toRaceInput(
            {
                ...RUN_VALUES,
                hyroxDivision: 'open_men',
                distanceKm: '10.5',
                location: ' Lisbon ',
            },
            TODAY
        )
        expect(input).toMatchObject({
            distanceM: 10500,
            hyroxDivision: null,
            targetTimeS: 2399,
            location: 'Lisbon',
        })
    })

    it('keeps neither distance nor division for multisport races', () => {
        expect(
            toRaceInput(
                {
                    ...RUN_VALUES,
                    raceType: 'ironman',
                    distanceKm: '113',
                    hyroxDivision: 'open_men',
                },
                TODAY
            )
        ).toMatchObject({ raceType: 'ironman', distanceM: null, hyroxDivision: null })
    })

    it('keeps neither distance nor division for other races', () => {
        expect(
            toRaceInput({ ...RUN_VALUES, raceType: 'other', hyroxDivision: 'open_men' }, TODAY)
        ).toMatchObject({ distanceM: null, hyroxDivision: null })
    })
})

describe('toRaceInput result', () => {
    const past = { ...RUN_VALUES, raceDate: '2026-05-01', resultTime: ' 41:42 ' }

    it('sends the result of a race dated today or earlier', () => {
        expect(toRaceInput(past, TODAY).resultTimeS).toBe(2502)
        expect(toRaceInput({ ...past, raceDate: TODAY }, TODAY).resultTimeS).toBe(2502)
    })

    it('does not send a result left over after the date moves to the future', () => {
        expect(toRaceInput({ ...past, raceDate: '2026-11-21' }, TODAY).resultTimeS).toBeNull()
    })

    it('always sends the result of a completed race and none for an upcoming one', () => {
        const done = { date: '2026-05-01', status: 'completed' } as const
        expect(toRaceInput(past, TODAY, done).resultTimeS).toBe(2502)
        const upcoming = { date: '2026-05-01', status: 'upcoming' } as const
        expect(toRaceInput(past, TODAY, upcoming).resultTimeS).toBeNull()
    })
})

describe('form value mapping', () => {
    it('starts empty with the profile division', () => {
        expect(emptyRaceFormValues('pro_women')).toMatchObject({
            raceType: 'hyrox',
            hyroxDivision: 'pro_women',
            priority: 'A',
        })
        expect(emptyRaceFormValues(null).hyroxDivision).toBe('')
        expect(emptyRaceFormValues(null).resultTime).toBe('')
    })

    it('turns a race into form strings', () => {
        expect(raceToFormValues(HYROX_RACE)).toMatchObject({
            targetTime: '1:10:00',
            distanceKm: '',
            hyroxDivision: 'open_men',
            notes: 'Bring grips',
        })
        expect(raceToFormValues(RUN_RACE)).toMatchObject({
            targetTime: '40:00',
            distanceKm: '10',
            location: '',
            resultTime: '',
        })
        expect(raceToFormValues(DONE_RACE).resultTime).toBe('41:42')
    })
})
