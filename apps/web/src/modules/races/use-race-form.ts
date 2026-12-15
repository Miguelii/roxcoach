import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
    HYROX_DIVISION_KEYS,
    type HyroxDivision,
} from '@roxcoach/bff/core/constants/hyrox.constants'
import { RACE_TYPES } from '@roxcoach/bff/core/constants/race.constants'
import { formatClock, parseClock } from '@roxcoach/bff/core/utils/formatters.utils'
import type { RaceDTO, RaceInput, RaceStatus } from '@roxcoach/bff/modules/races/types'
import { parseResultTime } from '@/modules/races/use-complete-race-form'

export type RaceFormValues = z.infer<ReturnType<typeof createRaceSchema>>

type OriginalRace = { date: string; status: RaceStatus }

const PRIORITIES = ['A', 'B', 'C'] as const

const MIN_GOAL_S = 60
const MAX_GOAL_S = 86400
const MIN_DISTANCE_KM = 0.4
const MAX_DISTANCE_KM = 200

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/u.test(value)

// `today` is the athlete's local date. `original` is the saved race when editing: an upcoming or
// cancelled race may keep a date that has passed (the server does the same), a completed one
// always carries a result.
export const needsResult = (raceDate: string, today: string, original?: OriginalRace) => {
    if (original) return original.status === 'completed'
    return isDate(raceDate) && raceDate <= today
}

const isDateAllowed = (raceDate: string, today: string, original?: OriginalRace) => {
    if (!original) return true
    if (original.status === 'completed') return raceDate <= today
    return raceDate > today || raceDate === original.date
}

// Inputs hold strings: distance in km, goal and result time `h:mm:ss`; an empty division means
// "not chosen".
export const createRaceSchema = (today: string, original?: OriginalRace) =>
    z
        .object({
            name: z.string().trim().min(1, 'Enter a name').max(80, 'Use at most 80 characters'),
            raceType: z.enum(RACE_TYPES),
            raceDate: z
                .string()
                .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Choose a date')
                .refine(
                    (value) => isDateAllowed(value, today, original),
                    original?.status === 'completed'
                        ? 'The date must be today or earlier'
                        : 'The date must be in the future'
                ),
            location: z.string().max(80, 'Use at most 80 characters'),
            distanceKm: z.string(),
            hyroxDivision: z.union([z.literal(''), z.enum(HYROX_DIVISION_KEYS)]),
            targetTime: z.string(),
            resultTime: z.string(),
            priority: z.enum(PRIORITIES),
            notes: z.string().max(500, 'Use at most 500 characters'),
        })
        .superRefine((value, ctx) => {
            if (
                needsResult(value.raceDate, today, original) &&
                parseResultTime(value.resultTime) === null
            )
                ctx.addIssue({
                    code: 'custom',
                    path: ['resultTime'],
                    message: 'Enter your time such as 1:12:30 (up to 24 hours)',
                })
            if (value.raceType === 'running') {
                const text = value.distanceKm.trim()
                const km = Number(text)
                if (!/^\d+(\.\d+)?$/u.test(text) || km < MIN_DISTANCE_KM || km > MAX_DISTANCE_KM)
                    ctx.addIssue({
                        code: 'custom',
                        path: ['distanceKm'],
                        message: `Enter a distance from ${MIN_DISTANCE_KM} to ${MAX_DISTANCE_KM} km`,
                    })
            }
            if (value.raceType === 'hyrox' && value.hyroxDivision === '')
                ctx.addIssue({
                    code: 'custom',
                    path: ['hyroxDivision'],
                    message: 'Choose a division',
                })
            const goal = parseClock(value.targetTime)
            if (goal === null || goal < MIN_GOAL_S || goal > MAX_GOAL_S)
                ctx.addIssue({
                    code: 'custom',
                    path: ['targetTime'],
                    message: 'Enter a goal time such as 1:10:00 (1 minute to 24 hours)',
                })
        })

export const emptyRaceFormValues = (defaultDivision: HyroxDivision | null): RaceFormValues => ({
    name: '',
    raceType: 'hyrox',
    raceDate: '',
    location: '',
    distanceKm: '',
    hyroxDivision: defaultDivision ?? '',
    targetTime: '',
    resultTime: '',
    priority: 'A',
    notes: '',
})

export const raceToFormValues = (race: RaceDTO): RaceFormValues => ({
    name: race.name,
    raceType: race.raceType,
    raceDate: race.raceDate,
    location: race.location ?? '',
    distanceKm: race.distanceM === null ? '' : String(race.distanceM / 1000),
    hyroxDivision: race.hyroxDivision ?? '',
    targetTime: formatClock(race.targetTimeS) ?? '',
    resultTime: formatClock(race.resultTimeS) ?? '',
    priority: race.priority,
    notes: race.notes ?? '',
})

// Converts validated form values to the server input. The distance only goes with running and the
// division only with hyrox (the server rejects any other combination).
export const toRaceInput = (
    values: RaceFormValues,
    today: string,
    original?: OriginalRace
): RaceInput => ({
    name: values.name.trim(),
    raceType: values.raceType,
    raceDate: values.raceDate,
    location: values.location.trim() === '' ? null : values.location.trim(),
    distanceM: values.raceType === 'running' ? Math.round(Number(values.distanceKm) * 1000) : null,
    hyroxDivision:
        values.raceType === 'hyrox' && values.hyroxDivision !== '' ? values.hyroxDivision : null,
    targetTimeS: parseClock(values.targetTime) ?? 0,
    priority: values.priority,
    notes: values.notes.trim() === '' ? null : values.notes.trim(),
    resultTimeS: needsResult(values.raceDate, today, original)
        ? parseResultTime(values.resultTime)
        : null,
})

export const useRaceForm = (defaults: RaceFormValues, today: string, original?: OriginalRace) =>
    useForm<RaceFormValues>({
        resolver: zodResolver(createRaceSchema(today, original)),
        defaultValues: defaults,
    })
