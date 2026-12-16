import 'server-only'

import { Effect } from 'effect'
import type { CorosSyncResult } from '@roxcoach/bff/core/constants/coros.constants'
import { ownsSyncLease } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { localDateIn } from '@roxcoach/bff/core/utils/date.utils'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    CorosConnectionNotFoundError,
    CorosInvalidFitError,
    CorosSessionExpiredError,
} from '@roxcoach/bff/lib/errors'
import type { LogProps } from '@roxcoach/bff/lib/log-writer'
import { persistLog } from '@roxcoach/bff/lib/server-logger'
import {
    COROS_CHECKPOINT_OVERLAP_DAYS,
    COROS_HISTORY_DAYS,
    COROS_SETTLE_MS,
} from '@roxcoach/bff/modules/coros/constants'
import {
    requireCorosReconnect,
    saveCorosCheckpoint,
    selectCorosConnection,
} from '@roxcoach/bff/modules/coros/repositories/coros-connections.repository'
import { reserveCorosFitDownload } from '@roxcoach/bff/modules/coros/repositories/coros-fit-quotas.repository'
import { collectCorosActivities } from '@roxcoach/bff/modules/coros/services/collect-coros-activities.service'
import {
    downloadCorosFit,
    listCorosActivities,
    type CorosDateRange,
} from '@roxcoach/bff/modules/coros/services/coros-activities.service'
import {
    createCorosAdminClient,
    DEFAULT_COROS_CONNECTION_DEPENDENCIES,
    type CorosConnectionDependencies,
} from '@roxcoach/bff/modules/coros/services/coros-connection.service'
import type { callCorosTool } from '@roxcoach/bff/modules/coros/services/coros-mcp.service'
import { openCorosSession } from '@roxcoach/bff/modules/coros/services/open-coros-session.service'
import type {
    CorosActivity,
    CorosConnectionRecord,
    CorosFitDownload,
    CorosMcpSession,
} from '@roxcoach/bff/modules/coros/types'
import { addDays } from '@roxcoach/bff/core/utils/week-dates.utils'
import {
    createImportContext,
    type ImportContext,
} from '@roxcoach/bff/modules/training/services/import-context.service'
import {
    findCorosDuplicateIds,
    findKnownCorosIds,
    importCorosActivity,
} from '@roxcoach/bff/modules/training/services/import-coros-activity.service'

type DownloadError =
    | Effect.Error<ReturnType<typeof downloadCorosFit>>
    | Effect.Error<ReturnType<typeof callCorosTool>>

type SyncDependencies = CorosConnectionDependencies & {
    createImportContext: (userId: string) => ReturnType<typeof createImportContext>
    listActivities: (
        session: CorosMcpSession,
        range: CorosDateRange
    ) => ReturnType<typeof listCorosActivities>
    downloadFit: (
        session: CorosMcpSession,
        activity: CorosActivity
    ) => Effect.Effect<CorosFitDownload, DownloadError>
    findKnownIds: typeof findKnownCorosIds
    findDuplicateIds: typeof findCorosDuplicateIds
    importActivity: (
        userId: string,
        fit: { id: string; bytes: Uint8Array },
        context: ImportContext
    ) => ReturnType<typeof importCorosActivity>
    reserveDownload: typeof reserveCorosFitDownload
    log: (props: LogProps) => Promise<void>
}

type AdminClient = ReturnType<CorosConnectionDependencies['createAdminClient']>

type SyncRun = {
    admin: AdminClient
    userId: string
    startedAt: string
    session: CorosMcpSession
    context: ImportContext
}

type ActivityOutcome =
    | 'imported'
    | 'skipped'
    | 'in-progress'
    | 'invalid'
    | 'local-quota'
    | 'coros-limit'
    | 'lease-lost'

type SyncLog = Pick<LogProps, 'level' | 'message' | 'metadata'>

const DEFAULT_SYNC_DEPENDENCIES: SyncDependencies = {
    ...DEFAULT_COROS_CONNECTION_DEPENDENCIES,
    createImportContext,
    listActivities: listCorosActivities,
    downloadFit: downloadCorosFit,
    findKnownIds: findKnownCorosIds,
    findDuplicateIds: findCorosDuplicateIds,
    importActivity: importCorosActivity,
    reserveDownload: reserveCorosFitDownload,
    log: persistLog,
}

const NOTHING_SYNCED: CorosSyncResult = {
    imported: 0,
    skipped: 0,
    remaining: 0,
    quotaReached: false,
}

const sessionExpired = () =>
    new CorosSessionExpiredError({
        cause: 'The athlete must authorize COROS again',
        error_hash: ErrorCode.COROS_SESSION_EXPIRED,
    })

const outcome = (value: ActivityOutcome) => value

// A log never decides the result of a sync.
const logSync = (run: SyncRun, dependencies: SyncDependencies, log: SyncLog) =>
    Effect.tryPromise(() =>
        dependencies.log({ ...log, prefix: 'corosSync', userId: run.userId })
    ).pipe(Effect.ignore)

const invalidFit = (run: SyncRun, dependencies: SyncDependencies, reason: string) =>
    logSync(run, dependencies, {
        level: 'error',
        message: 'A COROS FIT file could not be read',
        metadata: { reason },
    }).pipe(Effect.as(outcome('invalid')))

// Without an end time only the day is known, so the activity waits until that day is over.
const isStillSettling = (activity: CorosActivity, now: Date, timeZone: string) => {
    const settledBefore = new Date(now.getTime() - COROS_SETTLE_MS)
    return activity.endedAt === null
        ? activity.localDate >= localDateIn(settledBefore.toISOString(), timeZone)
        : Date.parse(activity.endedAt) > settledBefore.getTime()
}

const downloadAndImport = Effect.fn('downloadAndImportCorosActivity')(function* (
    run: SyncRun,
    activity: CorosActivity,
    dependencies: SyncDependencies
) {
    const download = yield* dependencies.downloadFit(run.session, activity)
    if (download.status === 'in-progress') return outcome('in-progress')
    const { created } = yield* dependencies.importActivity(
        run.userId,
        { id: activity.id, bytes: download.bytes },
        run.context
    )
    return outcome(created ? 'imported' : 'skipped')
})

const importOne = Effect.fn('importOneCorosActivity')(function* (
    run: SyncRun,
    activity: CorosActivity,
    dependencies: SyncDependencies
) {
    if (isStillSettling(activity, dependencies.now(), run.context.timeZone))
        return outcome('in-progress')

    const current = yield* selectCorosConnection(run.admin, run.userId)
    if (current === null || !ownsSyncLease(current.sync, run.startedAt))
        return outcome('lease-lost')
    if (!(yield* dependencies.reserveDownload(run.admin, run.userId))) return outcome('local-quota')

    return yield* downloadAndImport(run, activity, dependencies).pipe(
        Effect.catchTags({
            ActivityFileParseError: () =>
                invalidFit(run, dependencies, 'The FIT content could not be parsed'),
            ActivityFileTooLargeError: () => invalidFit(run, dependencies, 'The file is too large'),
            CorosInvalidFitError: ({ cause }) => invalidFit(run, dependencies, String(cause)),
            CorosRateLimitError: () => Effect.succeed(outcome('coros-limit')),
            DuplicateActivityFileError: () => Effect.succeed(outcome('skipped')),
        })
    )
})

const importActivities = Effect.fn('importCorosActivities')(function* (
    run: SyncRun,
    activities: CorosActivity[],
    dependencies: SyncDependencies
) {
    let imported = 0
    let skipped = 0
    let invalid = 0
    let inProgress = 0
    let quotaSource: 'local' | 'coros' | null = null
    let leaseLost = false
    const left: CorosActivity[] = []
    for (const [index, activity] of activities.entries()) {
        const result = yield* importOne(run, activity, dependencies).pipe(
            Effect.tapErrorTag('CorosToolRefusedError', () =>
                logSync(run, dependencies, {
                    level: 'warn',
                    message: 'COROS refused a FIT download',
                    metadata: { imported, remaining: left.length + activities.length - index },
                })
            )
        )
        if (result === 'local-quota') quotaSource = 'local'
        if (result === 'coros-limit') quotaSource = 'coros'
        if (result === 'lease-lost') leaseLost = true
        if (quotaSource !== null || leaseLost) {
            left.push(...activities.slice(index))
            break
        }
        if (result === 'imported') imported += 1
        else if (result === 'skipped') skipped += 1
        else left.push(activity)
        if (result === 'invalid') invalid += 1
        if (result === 'in-progress') inProgress += 1
    }

    if (quotaSource !== null)
        yield* logSync(run, dependencies, {
            level: 'warn',
            message: 'The COROS FIT quota stopped the sync',
            metadata: { source: quotaSource, imported, remaining: left.length },
        })
    if (inProgress > 0)
        yield* logSync(run, dependencies, {
            level: 'warn',
            message: 'COROS activities left for a later sync',
            metadata: { reason: 'in-progress', count: inProgress },
        })
    return { imported, skipped, invalid, left, leaseLost, quotaReached: quotaSource !== null }
})

const syncWithConnection = Effect.fn('syncCorosConnection')(function* (
    admin: AdminClient,
    userId: string,
    startedAt: string,
    connection: CorosConnectionRecord,
    dependencies: SyncDependencies
) {
    const session = yield* openCorosSession(userId, startedAt, connection, dependencies)
    if (session === null) return NOTHING_SYNCED

    const context = yield* dependencies.createImportContext(userId)
    const today = localDateIn(dependencies.now().toISOString(), context.timeZone)
    const from =
        connection.syncedThrough === null
            ? addDays(today, -COROS_HISTORY_DAYS)
            : addDays(connection.syncedThrough, -COROS_CHECKPOINT_OVERLAP_DAYS)
    const activities = yield* collectCorosActivities({ from, to: today }, (range) =>
        dependencies.listActivities(session, range)
    )

    const known = yield* dependencies.findKnownIds(
        userId,
        activities.map(({ id }) => id),
        context
    )
    const unknown = activities.filter(({ id }) => !known.has(id))
    const duplicates = yield* dependencies.findDuplicateIds(userId, unknown, context)
    const fresh = unknown.filter(({ id }) => !duplicates.has(id))

    const run: SyncRun = { admin, userId, startedAt, session, context }
    const done = yield* importActivities(run, fresh, dependencies)

    // The first activity left holds the checkpoint back, so the next sync finds it again.
    if (!done.leaseLost)
        yield* saveCorosCheckpoint(admin, userId, startedAt, done.left[0]?.localDate ?? today)
    if (done.invalid > 0)
        return yield* new CorosInvalidFitError({
            cause: `${done.invalid} COROS files could not be read`,
            error_hash: ErrorCode.COROS_INVALID_FIT,
        })

    const result: CorosSyncResult = {
        imported: done.imported,
        skipped: duplicates.size + done.skipped,
        remaining: done.left.length,
        quotaReached: done.quotaReached,
    }
    return result
})

// Imports what is missing since the checkpoint, oldest first. Safe to repeat: every import is durable
// on its own and an imported activity is never downloaded again. The caller holds the sync lease
// started at `startedAt`, and a run that lost it stops without writing.
export const syncCorosActivities = Effect.fn('syncCorosActivities')(function* (
    userId: string,
    startedAt: string,
    dependencies: SyncDependencies = DEFAULT_SYNC_DEPENDENCIES
) {
    const admin = yield* createCorosAdminClient(dependencies)
    const connection = yield* selectCorosConnection(admin, userId)
    if (connection === null)
        return yield* new CorosConnectionNotFoundError({
            cause: 'No COROS connection for this user',
            error_hash: ErrorCode.COROS_NO_CONNECTION,
        })
    if (!ownsSyncLease(connection.sync, startedAt)) return NOTHING_SYNCED
    if (connection.needsReconnect) return yield* sessionExpired()

    return yield* syncWithConnection(admin, userId, startedAt, connection, dependencies).pipe(
        Effect.tapErrorTag('CorosSessionExpiredError', () =>
            requireCorosReconnect(admin, userId, startedAt)
        )
    )
})
