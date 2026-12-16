// Reconstructed from the parsers of two public projects (see the COROS tech spec), not real answers.
// Replace them with an anonymized mock after the first real run.

type SampleRecord = {
    id: string
    date?: string
    sportType?: number
    start?: number
    end?: number
}

const TITLE_SEPARATOR = '—'

const recordText = (record: SampleRecord, index: number) =>
    [
        `${index + 1}. Outdoor Run ${TITLE_SEPARATOR} ${record.date ?? '2026-10-06'}`,
        '   Location: Morning Run',
        '   Duration: 57:37 | Distance: 10.02 km',
        ...(record.start === undefined
            ? []
            : [`   startTimestamp=${record.start} | endTimestamp=${record.end ?? record.start}`]),
        `   LabelId: ${record.id} | SportType: ${record.sportType ?? 100}`,
    ].join('\n')

export const sportRecordsText = (records: SampleRecord[], announced = records.length) =>
    `Sport Records (${announced} records)\n\n${records.map(recordText).join('\n\n')}`

export const FIT_LINK = 'https://s3eu.coros.com/fit/1/480000000000000001.fit'
export const fitLinkText = (link: string) =>
    `FIT files (1)\n\n1. 480000000000000001.fit\n   ${link}`
export const IN_PROGRESS_TEXT = 'The activity is still in progress. Try again later.'
export const QUOTA_TEXT = 'The daily FIT download limit of 50 files was reached.'
// A real answer of the live server.
export const ANOMALY_TEXT =
    'Tool call anomalies detected. High risk of session context pollution or request exceeds the LLM capability boundary. Resolution Strategy: 1. Initialize a new session to reset context; 2. Upgrade or switch to a high-capacity model instance.'
