import { HYROX_DIVISIONS } from '@roxcoach/bff/core/constants/hyrox.constants'
import type { RaceInput, RaceStatus } from '@roxcoach/bff/modules/races/types'

type RaceField = keyof RaceInput

type ValidationResult = { ok: true } | { ok: false; field: RaceField; message: string }

export type RaceContext =
    | { kind: 'create' }
    | { kind: 'edit'; status: RaceStatus; originalDate: string }

const fail = (field: RaceField, message: string): ValidationResult => ({
    ok: false,
    field,
    message,
})

// True for a real calendar date written as YYYY-MM-DD (rejects 2026-02-30).
const isCalendarDate = (value: string): boolean => {
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false
    const parsed = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

const validateResultAndDate = (
    input: RaceInput,
    today: string,
    context: RaceContext
): ValidationResult => {
    const hasTakenPlace = input.raceDate <= today
    const isCompleted = context.kind === 'edit' && context.status === 'completed'

    if (isCompleted) {
        if (!hasTakenPlace) return fail('raceDate', 'Date must be today or earlier')
        if (input.resultTimeS === null)
            return fail('resultTimeS', 'Enter the result time of a race that already took place')
        return validateResultTime(input.resultTimeS)
    }

    if (context.kind === 'edit') {
        if (hasTakenPlace && input.raceDate !== context.originalDate)
            return fail('raceDate', 'Date must be in the future')
        return input.resultTimeS === null
            ? { ok: true }
            : fail('resultTimeS', 'Only a race that already took place has a result')
    }

    if (!hasTakenPlace)
        return input.resultTimeS === null
            ? { ok: true }
            : fail('resultTimeS', 'A future race has no result yet')
    if (input.resultTimeS === null)
        return fail('resultTimeS', 'Enter the result time of a race that already took place')
    return validateResultTime(input.resultTimeS)
}

// Returns the first problem found, or { ok: true }. `today` is the athlete's local date.
export const validateRace = (
    input: RaceInput,
    today: string,
    context: RaceContext
): ValidationResult => {
    const nameLength = input.name.trim().length
    if (nameLength < 1 || nameLength > 80) return fail('name', 'Name must be 1 to 80 characters')
    if (!isCalendarDate(input.raceDate)) return fail('raceDate', 'Date is not a valid date')
    if (input.location !== null && input.location.length > 80)
        return fail('location', 'Location must be at most 80 characters')

    if (input.raceType === 'running') {
        const distance = input.distanceM
        if (distance === null || !Number.isInteger(distance) || distance < 400 || distance > 200000)
            return fail('distanceM', 'Distance must be 400 to 200000 meters')
    }
    if (input.raceType !== 'running' && input.raceType !== 'hyrox' && input.distanceM !== null)
        return fail('distanceM', 'Only running races have a distance')
    if (input.raceType !== 'hyrox' && input.hyroxDivision !== null)
        return fail('hyroxDivision', 'Only Hyrox races have a division')
    if (input.raceType === 'hyrox') {
        if (
            input.hyroxDivision === null ||
            !HYROX_DIVISIONS.some((division) => division.key === input.hyroxDivision)
        )
            return fail('hyroxDivision', 'A valid Hyrox division is required')
        if (input.distanceM !== null) return fail('distanceM', 'Hyrox races have no distance')
    }

    if (!Number.isInteger(input.targetTimeS) || input.targetTimeS < 60 || input.targetTimeS > 86400)
        return fail('targetTimeS', 'Target time must be 1 minute to 24 hours')
    if (input.notes !== null && input.notes.length > 500)
        return fail('notes', 'Notes must be at most 500 characters')
    return validateResultAndDate(input, today, context)
}

export const validateResultTime = (resultTimeS: number): ValidationResult =>
    Number.isInteger(resultTimeS) && resultTimeS >= 1 && resultTimeS <= 86400
        ? { ok: true }
        : fail('resultTimeS', 'Result time must be 1 second to 24 hours')
