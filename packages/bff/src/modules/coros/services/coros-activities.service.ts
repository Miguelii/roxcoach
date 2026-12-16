import 'server-only'

import { Effect } from 'effect'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    CorosActivityFormatError,
    CorosInvalidFitError,
    CorosRateLimitError,
} from '@roxcoach/bff/lib/errors'
import { COROS_LIST_LIMIT, COROS_MAX_FIT_BYTES } from '@roxcoach/bff/modules/coros/constants'
import {
    callCorosTool,
    corosToolRefused,
} from '@roxcoach/bff/modules/coros/services/coros-mcp.service'
import {
    corosRequestError,
    corosResponseError,
    DEFAULT_COROS_DEPS,
    requestCoros,
    type CorosDeps,
} from '@roxcoach/bff/modules/coros/services/coros-request.service'
import {
    logCorosAnswer,
    logCorosResponse,
    loggableFileStart,
} from '@roxcoach/bff/modules/coros/services/log-coros-answer.service'
import type {
    CorosActivity,
    CorosFitDownload,
    CorosMcpSession,
} from '@roxcoach/bff/modules/coros/types'
import { isCorosUrl } from '@roxcoach/bff/modules/coros/utils/coros-url.utils'
import { hasFitSignature, readBytesUpTo } from '@roxcoach/bff/modules/coros/utils/fit-file.utils'
import { readSportRecords } from '@roxcoach/bff/modules/coros/utils/sport-records.utils'
import {
    firstLink,
    saysInProgress,
    saysQuotaReached,
} from '@roxcoach/bff/modules/coros/utils/tool-text.utils'

export type CorosDateRange = { from: string; to: string }

const LIST_TOOL = 'querySportRecords'
const FIT_LINK_TOOL = 'queryActivityFitFileDownloadUrls'
const FIT_FILE_STEP = 'fitFile'

const compactDate = (localDate: string) => localDate.replaceAll('-', '')

const formatError = (cause: string) =>
    new CorosActivityFormatError({ cause, error_hash: ErrorCode.COROS_ACTIVITY_FORMAT })

const invalidFit = (cause: string) =>
    new CorosInvalidFitError({ cause, error_hash: ErrorCode.COROS_INVALID_FIT })

const readActivityList = Effect.fn('readCorosActivityList')(function* (
    text: string,
    isError: boolean
) {
    if (isError) return yield* corosToolRefused(LIST_TOOL)

    const records = readSportRecords(text)
    if (records === null) return yield* formatError('The COROS activity list could not be read')
    const { activities, announced } = records
    // A full page may announce every record of the range: the caller splits it.
    const isFullPage = activities.length >= COROS_LIST_LIMIT && announced > activities.length
    if (announced !== activities.length && !isFullPage)
        return yield* formatError(
            `COROS announced ${announced} activities and ${activities.length} were read`
        )
    return activities
})

export const listCorosActivities = Effect.fn('listCorosActivities')(function* (
    session: CorosMcpSession,
    range: CorosDateRange,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) {
    const { text, isError } = yield* callCorosTool(
        session,
        LIST_TOOL,
        {
            startDate: compactDate(range.from),
            endDate: compactDate(range.to),
            limit: COROS_LIST_LIMIT,
        },
        deps
    )
    return yield* readActivityList(text, isError).pipe(
        Effect.tapError(() => logCorosAnswer(session, { step: LIST_TOOL, received: text }, deps))
    )
})

// Null when the activity is still being recorded.
const readFitLink = Effect.fn('readCorosFitLink')(function* (text: string, isError: boolean) {
    const link = isError ? null : firstLink(text)
    if (link !== null)
        return isCorosUrl(link)
            ? link
            : yield* corosResponseError('The FIT link is not a COROS host')

    if (saysInProgress(text)) return null
    if (saysQuotaReached(text))
        return yield* new CorosRateLimitError({
            cause: 'COROS answered that the FIT limit was reached',
            error_hash: ErrorCode.COROS_RATE_LIMIT,
        })
    if (isError) return yield* corosToolRefused(FIT_LINK_TOOL)
    return yield* formatError('The COROS answer has no FIT link')
})

const requestFitFile = Effect.fn('requestCorosFitFile')(function* (
    session: CorosMcpSession,
    link: string,
    deps: CorosDeps
) {
    const logResponse = (failed: Response) => logCorosResponse(session, FIT_FILE_STEP, failed, deps)
    const response = yield* requestCoros(deps, link, {}, logResponse)
    if (!response.ok) {
        yield* logResponse(response)
        return yield* corosResponseError(`The COROS file host answered HTTP ${response.status}`)
    }
    const bytes = yield* Effect.tryPromise({
        try: () => readBytesUpTo(response, COROS_MAX_FIT_BYTES),
        catch: () => corosRequestError('The COROS file could not be read'),
    })
    if (bytes === null) return yield* invalidFit('The file is too large')
    if (!hasFitSignature(bytes)) {
        yield* logCorosAnswer(
            session,
            {
                step: FIT_FILE_STEP,
                status: response.status,
                bytes: bytes.byteLength,
                received: loggableFileStart(bytes),
            },
            deps
        )
        return yield* invalidFit('The file has no FIT signature')
    }
    return bytes
})

export const downloadCorosFit = Effect.fn('downloadCorosFit')(function* (
    session: CorosMcpSession,
    activity: CorosActivity,
    deps: CorosDeps = DEFAULT_COROS_DEPS
) {
    const { text, isError } = yield* callCorosTool(
        session,
        FIT_LINK_TOOL,
        { labelId: activity.id, sportType: activity.sportType },
        deps
    )
    const link = yield* readFitLink(text, isError).pipe(
        Effect.tapError(() =>
            logCorosAnswer(session, { step: FIT_LINK_TOOL, received: text }, deps)
        )
    )
    const download: CorosFitDownload =
        link === null
            ? { status: 'in-progress' }
            : { status: 'ready', bytes: yield* requestFitFile(session, link, deps) }
    return download
})
