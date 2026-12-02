import { z } from 'zod'
import { LYFTA_EXPECTED_VALUES, LYFTA_WEIGHT_UNITS } from '@/_bff/modules/lyfta/constants'
import type {
    LyftaCompletedSet,
    LyftaExercise,
    LyftaJsonValue,
    LyftaParseIssue,
    LyftaWorkout,
    LyftaWorkoutPage,
    ParseResult,
} from '@/_bff/modules/lyfta/types'
import {
    describeReceived,
    fieldName,
    issueAt,
    uniqueByPath,
} from '@/_bff/modules/lyfta/utils/parse-issues.utils'
import { parseSetRecords } from '@/_bff/modules/lyfta/utils/set-records.utils'

type RawExercise = z.output<typeof rawExerciseSchema>
type RawPage = z.output<typeof rawPageSchema>
type RawSet = z.output<typeof rawSetSchema>
type RawWorkout = z.output<typeof rawWorkoutSchema>
type WeightUnit = z.output<typeof weightUnitSchema>
type ValidatedField = Exclude<
    keyof RawPage | keyof RawWorkout | keyof RawExercise | keyof RawSet,
    'record_type' | 'record_level' | 'record_value'
>

const numericId = z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d*$/u)])
const POUNDS_TO_KILOGRAMS = 0.45359237
const EXPECTED_BY_FIELD = new Map<PropertyKey, string>(
    Object.entries(LYFTA_EXPECTED_VALUES satisfies Record<ValidatedField, string>)
)

const optionalIntegerSchema = z
    .union([
        z.number().int(),
        z
            .string()
            .trim()
            .length(0)
            .transform(() => null),
        z
            .string()
            .trim()
            .regex(/^-?\d+$/u)
            .transform(Number)
            .pipe(z.number().int()),
        z.null().transform(() => null),
    ])
    .optional()
    .transform((value) => value ?? null)
    .refine((value) => value === null || value >= 0)

const optionalWeightSchema = z
    .union([
        z.number(),
        z
            .string()
            .trim()
            .length(0)
            .transform(() => null),
        z
            .string()
            .trim()
            .regex(/^-?\d+(?:\.\d+)?$/u)
            .transform(Number)
            .pipe(z.number()),
        z.null().transform(() => null),
    ])
    .optional()
    .transform((value) => value ?? null)
    .refine((value) => value === null || value >= 0)

const optionalRirSchema = optionalIntegerSchema

function isLyftaExerciseImageUrl(value: string): boolean {
    const url = new URL(value)
    const isLyftaCatalogImage =
        url.hostname === 'lyfta.app' && url.pathname.startsWith('/images/exercises/')
    const isGymvisualImage =
        url.hostname === 'apilyfta.com' && url.pathname.startsWith('/static/GymvisualPNG/')

    return (
        url.protocol === 'https:' &&
        url.port === '' &&
        url.username === '' &&
        url.password === '' &&
        url.search === '' &&
        url.hash === '' &&
        (isLyftaCatalogImage || isGymvisualImage)
    )
}

const exerciseImageUrlSchema = z
    .url()
    .refine(isLyftaExerciseImageUrl)
    .nullable()
    .optional()
    .transform((value) => value ?? null)

const rawSetSchema = z.object({
    is_completed: z.boolean(),
    reps: z.custom<LyftaJsonValue>().optional(),
    weight: z.custom<LyftaJsonValue>().optional(),
    rir: z.custom<LyftaJsonValue>().optional(),
    // Set only on the set that broke a record: comma separated lists of the same length.
    record_type: z.custom<LyftaJsonValue>().optional(),
    record_level: z.custom<LyftaJsonValue>().optional(),
    record_value: z.custom<LyftaJsonValue>().optional(),
})

const rawExerciseSchema = z.object({
    exercise_id: numericId,
    excercise_name: z.string().trim().min(1),
    exercise_image: exerciseImageUrlSchema,
    sets: z.array(rawSetSchema),
})

const weightUnitSchema = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.enum(['kg', 'lb', 'lbs']))

const workoutDateSchema = z.union([
    z.iso.datetime({ offset: true }),
    z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/u)
        .transform((value) => `${value.replace(' ', 'T')}Z`)
        .pipe(z.iso.datetime({ offset: true })),
])

const rawWorkoutSchema = z.object({
    id: numericId,
    title: z.string().trim().min(1),
    workout_perform_date: workoutDateSchema,
    workout_duration: z
        .union([z.string().regex(/^\d{2,}:[0-5]\d:[0-5]\d$/u), z.literal(''), z.null()])
        .optional(),
    weight_unit: weightUnitSchema.nullable().optional(),
    body_weight: z.custom<LyftaJsonValue>().optional(),
    total_volume: z.custom<LyftaJsonValue>().optional(),
    exercises: z.array(rawExerciseSchema),
})

const rawPageSchema = z.object({
    status: z.literal(true),
    total_pages: z.number().int().nonnegative(),
    current_page: z.number().int().positive(),
    workouts: z.array(rawWorkoutSchema),
})

function missingWeightUnitIssue(
    input: LyftaJsonValue,
    workoutIndex: number,
    reason: string
): LyftaParseIssue {
    return issueAt(
        input,
        ['workouts', workoutIndex, 'weight_unit'],
        `${LYFTA_WEIGHT_UNITS}, required because ${reason}`
    )
}

// An issue on an array element or on the whole body (no field name) means it was not an object.
function expectedForSchemaIssue(path: readonly PropertyKey[], zodMessage: string): string {
    const field = fieldName(path)
    if (field === undefined) return 'an object'
    return EXPECTED_BY_FIELD.get(field) ?? zodMessage
}

function parseCompletedSets(
    input: LyftaJsonValue,
    exercise: RawExercise,
    workoutIndex: number,
    exerciseIndex: number,
    weightUnit: WeightUnit | null | undefined,
    issues: LyftaParseIssue[]
): LyftaCompletedSet[] {
    const result: LyftaCompletedSet[] = []

    for (const [setIndex, set] of exercise.sets.entries()) {
        const reps = optionalIntegerSchema.safeParse(set.reps)
        const weight = optionalWeightSchema.safeParse(set.weight)
        const rir = optionalRirSchema.safeParse(set.rir)
        const setPath = ['workouts', workoutIndex, 'exercises', exerciseIndex, 'sets', setIndex]

        // Some accounts log sets with reps and weight but Lyfta never marks them completed, so a
        // set is kept when it is completed or carries reps or weight. An incomplete set that is
        // empty or malformed is skipped quietly; only completed sets fail validation.
        if (!set.is_completed) {
            const hasValues =
                (reps.success && reps.data !== null) || (weight.success && weight.data !== null)
            if (!reps.success || !weight.success || !rir.success || !hasValues) continue
        }

        if (!reps.success)
            issues.push(issueAt(input, [...setPath, 'reps'], LYFTA_EXPECTED_VALUES.reps))
        if (!weight.success) {
            issues.push(issueAt(input, [...setPath, 'weight'], LYFTA_EXPECTED_VALUES.weight))
        }
        if (!rir.success)
            issues.push(issueAt(input, [...setPath, 'rir'], LYFTA_EXPECTED_VALUES.rir))
        if (!reps.success || !weight.success || !rir.success) continue

        let loadKg: number | null = null
        if (weight.data !== null) {
            if (weightUnit === null || weightUnit === undefined) {
                const reason = `exercises.${exerciseIndex}.sets.${setIndex}.weight is ${describeReceived(set.weight)}`
                issues.push(missingWeightUnitIssue(input, workoutIndex, reason))
                continue
            }
            loadKg = toKilograms(weight.data, weightUnit)
        }

        const records = parseSetRecords(set)
        result.push({
            setIndex: setIndex + 1,
            reps: reps.data,
            loadKg,
            rir: rir.data,
            ...(records.length > 0 && { records }),
        })
    }

    return result
}

function parseWorkout(
    input: LyftaJsonValue,
    raw: RawWorkout,
    index: number,
    issues: LyftaParseIssue[]
): LyftaWorkout {
    const bodyWeight = optionalWeightSchema.safeParse(raw.body_weight)
    const totalVolume = optionalWeightSchema.safeParse(raw.total_volume)
    const weightUnit = raw.weight_unit ?? undefined
    if (!bodyWeight.success) {
        issues.push(
            issueAt(input, ['workouts', index, 'body_weight'], LYFTA_EXPECTED_VALUES.body_weight)
        )
    }
    if (!totalVolume.success) {
        issues.push(
            issueAt(input, ['workouts', index, 'total_volume'], LYFTA_EXPECTED_VALUES.total_volume)
        )
    }

    if (weightUnit === undefined) {
        if (bodyWeight.success && bodyWeight.data !== null) {
            const reason = `body_weight is ${describeReceived(raw.body_weight)}`
            issues.push(missingWeightUnitIssue(input, index, reason))
        } else if (totalVolume.success && totalVolume.data !== null) {
            const reason = `total_volume is ${describeReceived(raw.total_volume)}`
            issues.push(missingWeightUnitIssue(input, index, reason))
        }
    }

    const exercises: LyftaExercise[] = raw.exercises.map((exercise, exerciseIndex) => ({
        exerciseId: String(exercise.exercise_id),
        name: exercise.excercise_name,
        imageUrl: exercise.exercise_image,
        sets: parseCompletedSets(input, exercise, index, exerciseIndex, weightUnit, issues),
    }))

    return {
        sourceId: String(raw.id),
        title: raw.title,
        startedAt: new Date(raw.workout_perform_date).toISOString(),
        durationSeconds: parseWorkoutDuration(raw.workout_duration),
        bodyWeightKg:
            bodyWeight.success && bodyWeight.data !== null && weightUnit !== undefined
                ? toKilograms(bodyWeight.data, weightUnit)
                : null,
        totalVolumeKgReps:
            totalVolume.success && totalVolume.data !== null && weightUnit !== undefined
                ? toKilograms(totalVolume.data, weightUnit)
                : null,
        exercises,
    }
}

function toKilograms(value: number, unit: WeightUnit): number {
    if (unit === 'kg') return value
    return Number((value * POUNDS_TO_KILOGRAMS).toFixed(3))
}

function parseWorkoutDuration(value: RawWorkout['workout_duration']): number | null {
    if (value === undefined || value === null || value === '') return null
    const [hours, minutes, seconds] = value.split(':').map(Number)
    return hours * 3600 + minutes * 60 + seconds
}

export function parseLyftaWorkoutPage(
    input: LyftaJsonValue,
    requestedPage: number
): ParseResult<LyftaWorkoutPage> {
    const parsed = rawPageSchema.safeParse(input)
    if (!parsed.success) {
        return {
            success: false,
            issues: uniqueByPath(
                parsed.error.issues.map((issue) =>
                    issueAt(input, issue.path, expectedForSchemaIssue(issue.path, issue.message))
                )
            ),
        }
    }

    const {
        current_page: currentPage,
        total_pages: totalPages,
        workouts: rawWorkouts,
    } = parsed.data

    if (
        !Number.isSafeInteger(requestedPage) ||
        requestedPage < 1 ||
        currentPage !== requestedPage ||
        (totalPages > 0 && requestedPage > totalPages) ||
        (totalPages === 0 && rawWorkouts.length > 0)
    ) {
        const received = `current_page ${currentPage}, total_pages ${totalPages}, ${rawWorkouts.length} workouts`
        const expected = `current_page ${requestedPage} (the requested page), at most total_pages, and no workouts when total_pages is 0`
        return { success: false, issues: [{ path: 'pagination', received, expected }] }
    }

    const issues: LyftaParseIssue[] = []
    const workouts = rawWorkouts.map((workout, index) =>
        parseWorkout(input, workout, index, issues)
    )
    const indexBySourceId = new Map<string, number>()
    for (const [index, workout] of workouts.entries()) {
        const firstIndex = indexBySourceId.get(workout.sourceId)
        if (firstIndex === undefined) {
            indexBySourceId.set(workout.sourceId, index)
            continue
        }
        const expected = `an id no other workout of the page has (workouts.${firstIndex} has it too)`
        issues.push(issueAt(input, ['workouts', index, 'id'], expected))
    }
    if (issues.length > 0) return { success: false, issues: uniqueByPath(issues) }

    return { success: true, data: { currentPage, totalPages, workouts } }
}
