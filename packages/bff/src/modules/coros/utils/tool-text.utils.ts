import { z } from 'zod'

const ANOMALY = /^\s*"?\s*Tool call anomalies detected\b/iu
const IN_PROGRESS = /\bin progress\b/iu
const QUOTA = /\b(?:quota|limit)\b/iu
const LINK = /https?:\/\/[^\s"'<>)\]\\]+/u

const quotedTextSchema = z.string()

// COROS sends some answers as a JSON string inside the text, with its line breaks escaped.
export function unquoteToolText(text: string): string {
    if (!text.trim().startsWith('"')) return text
    try {
        return quotedTextSchema.parse(JSON.parse(text))
    } catch {
        return text
    }
}

// COROS also sends this refusal as a normal answer, without the error mark.
export const isAnomalyRefusal = (text: string): boolean => ANOMALY.test(text)

export const saysInProgress = (text: string): boolean => IN_PROGRESS.test(text)

export const saysQuotaReached = (text: string): boolean => QUOTA.test(text)

export const firstLink = (text: string): string | null => LINK.exec(text)?.[0] ?? null
