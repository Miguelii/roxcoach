import { createDBPublicAdminClient } from '@roxcoach/bff/core/db/admin'
import { PublicDbTables } from '@roxcoach/bff/core/db/tables'
import {
    serializeLogMetadata,
    serializeLogValue,
    type LogMetadata,
    type LogValue,
} from '@roxcoach/bff/lib/log-serializer'
import {
    createLogWriter,
    shouldPersistLogs,
    type LogProps,
    type LogRow,
} from '@roxcoach/bff/lib/log-writer'
import { RuntimeEnv } from '@roxcoach/env/presets/runtime.env'

export type { LogProps } from '@roxcoach/bff/lib/log-writer'

type LogDetails = {
    timestamp: string
    userId?: string
    error?: LogValue
    metadata?: LogMetadata
}

function buildDetails(props: LogProps): LogDetails {
    const { error, metadata, userId } = props
    const details: LogDetails = { timestamp: new Date().toISOString() }

    if (userId !== undefined) details.userId = userId

    if (error !== undefined) details.error = serializeLogValue(error)

    if (metadata !== undefined) details.metadata = serializeLogMetadata(metadata)

    return details
}

// Never throws: it runs inside the error path of runEffect, where a throw would replace the mapped
// TRPCError with a different, distinguishable failure. When the payload cannot be serialized (a
// throwing getter or Proxy) only the header is printed, never the payload.
export function logToConsole(props: LogProps): void {
    const { level, prefix, message } = props
    const header = message ? `[${prefix}] ${message}` : `[${prefix}]`

    try {
        console[level](header, buildDetails(props))
    } catch {
        try {
            console[level](header, { serializationFailed: true })
        } catch {
            // The console itself is unusable: nothing left to do
        }
    }
}

const insertLogRow = async (row: LogRow) => {
    const { error } = await createDBPublicAdminClient().from(PublicDbTables.LOGS).insert(row)
    if (error) throw new Error(error.message)
}

export const createServerLogWriter = (schedule: (run: () => Promise<void>) => void) =>
    createLogWriter({
        enabled: shouldPersistLogs(RuntimeEnv.NODE_ENV, RuntimeEnv.NEXT_LOGS_PERSIST),
        insert: insertLogRow,
        schedule,
        reportFailure: (message) => {
            console.error('[Logger] persist failed', message)
        },
    })

const writer = createServerLogWriter((run) => {
    void run()
})

export async function persistLog(props: LogProps): Promise<void> {
    logToConsole(props)
    await writer.persist(props)
}
