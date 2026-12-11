import { z } from 'zod'
import type { LyftaJsonValue, LyftaSetRecord } from '@roxcoach/bff/modules/lyfta/types'

// Set only on the set that broke a record: comma separated lists of the same length.
type RawSetRecordFields = {
    record_type?: LyftaJsonValue
    record_level?: LyftaJsonValue
    record_value?: LyftaJsonValue
}

// "1,3" or 1 -> ['1', '3'] / ['1']; anything else (null, missing, an object) -> [].
const recordListSchema = z
    .union([z.string(), z.number().transform(String)])
    .transform((text) =>
        text
            .split(',')
            .map((part) => part.trim())
            .filter((part) => part.length > 0)
    )
    .catch([])

const splitList = (value: LyftaJsonValue | undefined): string[] => recordListSchema.parse(value)

const toNonNegativeNumber = (text: string | undefined): number | null => {
    if (text === undefined) return null
    const number = Number(text)
    return Number.isFinite(number) && number >= 0 ? number : null
}

// Records are extra information, never a reason to reject a workout: a malformed or unknown entry is
// dropped instead of failing validation.
export function parseSetRecords(set: RawSetRecordFields): LyftaSetRecord[] {
    const types = splitList(set.record_type)
    const levels = splitList(set.record_level)
    const values = splitList(set.record_value)
    const records: LyftaSetRecord[] = []

    for (const [index, rawType] of types.entries()) {
        const type = Number(rawType)
        if (!Number.isInteger(type) || type < 1) continue
        records.push({
            type,
            level: toNonNegativeNumber(levels[index]),
            value: toNonNegativeNumber(values[index]),
        })
    }
    return records
}
