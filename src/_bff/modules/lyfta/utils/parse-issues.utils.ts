import { z } from 'zod'
import type { LyftaJsonValue, LyftaParseIssue } from '@/_bff/modules/lyfta/types'

const MAX_RECEIVED_LENGTH = 60
const MAX_RECEIVED_KEYS = 5
const MAX_REPORTED_ISSUES = 10

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`

// Upstream values reach the logs, so they are cut short: strings to 60 characters, objects to their
// first keys and arrays to their length.
const receivedSchema = z.union([
    z.undefined().transform(() => 'nothing (field absent)'),
    z.array(z.unknown()).transform((items) => `an array of ${plural(items.length, 'item')}`),
    z.record(z.string(), z.unknown()).transform((object) => {
        const keys = Object.keys(object)
        if (keys.length === 0) return 'an empty object'
        const shown = keys.slice(0, MAX_RECEIVED_KEYS).map((key) => JSON.stringify(key))
        const hidden = keys.length - shown.length
        return `an object with keys ${shown.join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}`
    }),
    z
        .string()
        .transform((text) =>
            text.length > MAX_RECEIVED_LENGTH
                ? `${JSON.stringify(text.slice(0, MAX_RECEIVED_LENGTH))}... (${text.length} characters)`
                : JSON.stringify(text)
        ),
    z.union([z.number(), z.boolean(), z.null()]).transform((value) => JSON.stringify(value)),
])

const containerSchema = z.union([
    z.array(z.custom<LyftaJsonValue>()),
    z.record(z.string(), z.custom<LyftaJsonValue>()),
])
const workoutIndexSchema = z.number().int().nonnegative()
const workoutIdSchema = z.union([z.string(), z.number()])

export const describeReceived = (value: LyftaJsonValue | undefined): string =>
    receivedSchema.parse(value)

function valueAtPath(
    input: LyftaJsonValue,
    path: readonly PropertyKey[]
): LyftaJsonValue | undefined {
    let current: LyftaJsonValue | undefined = input
    for (const key of path) {
        const container = containerSchema.safeParse(current)
        if (!container.success) return undefined
        current = Array.isArray(container.data)
            ? container.data[Number(key)]
            : container.data[String(key)]
    }
    return current
}

function describeWorkout(input: LyftaJsonValue, path: readonly PropertyKey[]): string | undefined {
    const index = workoutIndexSchema.safeParse(path[1])
    if (path[0] !== 'workouts' || !index.success) return undefined
    const id = workoutIdSchema.safeParse(valueAtPath(input, ['workouts', index.data, 'id']))
    if (!id.success) return undefined
    const date = z
        .string()
        .safeParse(valueAtPath(input, ['workouts', index.data, 'workout_perform_date']))
    return date.success
        ? `workout ${id.data} on ${describeReceived(date.data)}`
        : `workout ${id.data}`
}

// The name of the field a path ends in, or undefined for the whole body or an array element.
export const fieldName = (path: readonly PropertyKey[]): string | undefined => {
    const last = z.string().safeParse(path.at(-1))
    return last.success ? last.data : undefined
}

export function issueAt(
    input: LyftaJsonValue,
    path: readonly PropertyKey[],
    expected: string
): LyftaParseIssue {
    const workout = describeWorkout(input, path)
    return {
        path: path.length > 0 ? path.join('.') : 'response',
        ...(workout !== undefined && { workout }),
        received: describeReceived(valueAtPath(input, path)),
        expected,
    }
}

export function uniqueByPath(issues: LyftaParseIssue[]): LyftaParseIssue[] {
    const byPath = new Map<string, LyftaParseIssue>()
    for (const issue of issues) if (!byPath.has(issue.path)) byPath.set(issue.path, issue)
    return [...byPath.values()]
}

export function formatLyftaParseIssues(issues: LyftaParseIssue[]): string {
    const listed = issues.slice(0, MAX_REPORTED_ISSUES).map((issue) => {
        const workout = issue.workout === undefined ? '' : ` (${issue.workout})`
        return `${issue.path}${workout} received ${issue.received}, expected ${issue.expected}`
    })
    const hidden = issues.length - listed.length
    if (hidden > 0) listed.push(`and ${plural(hidden, 'more issue')}`)
    return listed.join('; ')
}
