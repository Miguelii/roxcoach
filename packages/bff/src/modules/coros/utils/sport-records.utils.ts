import { z } from 'zod'
import type { CorosActivity } from '@roxcoach/bff/modules/coros/types'
import { unquoteToolText } from '@roxcoach/bff/modules/coros/utils/tool-text.utils'

type SportRecords = { activities: CorosActivity[]; announced: number }

const NO_RECORDS = /^\s*No sport records found\b/iu
const ANNOUNCED = /\((\d+) records?\)/iu
const RECORD_START = /\n(?=[ \t]*\d+\.\s+\S)/u
const TITLE_DATE = /^\s*\d+\.\s+\S.*?\b(\d{4}-\d{2}-\d{2})\b/u
const IDENTIFIERS = /\bLabelId:\s*(\d+)\s*\|\s*SportType:\s*(\d+)/giu
const START_SECONDS = /\bstartTimestamp=(\d{10})\b/u
const END_SECONDS = /\bendTimestamp=(\d{10})\b/u

const localDateSchema = z.iso.date()

const instant = (pattern: RegExp, block: string) => {
    const seconds = pattern.exec(block)?.[1]
    return seconds === undefined ? null : new Date(Number(seconds) * 1000).toISOString()
}

const readRecord = (block: string): CorosActivity | null => {
    const localDate = localDateSchema.safeParse(TITLE_DATE.exec(block)?.[1])
    const identifiers = [...block.matchAll(IDENTIFIERS)]
    if (!localDate.success || identifiers.length !== 1) return null
    const [, id, sportType] = identifiers[0]
    return {
        id,
        sportType: Number(sportType),
        localDate: localDate.data,
        startedAt: instant(START_SECONDS, block),
        endedAt: instant(END_SECONDS, block),
    }
}

// The text is written for a language model and its format is not published, so anything unexpected
// answers null: a record skipped in silence would be lost behind the checkpoint.
export function readSportRecords(answer: string): SportRecords | null {
    const text = unquoteToolText(answer)
    if (NO_RECORDS.test(text)) return { activities: [], announced: 0 }

    const [header, ...blocks] = text.split(RECORD_START)
    const announced = ANNOUNCED.exec(header)?.[1]
    if (announced === undefined) return null

    const activities: CorosActivity[] = []
    for (const block of blocks) {
        const activity = readRecord(block)
        if (activity === null) return null
        activities.push(activity)
    }
    return { activities, announced: Number(announced) }
}
