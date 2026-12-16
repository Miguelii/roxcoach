import {
    COROS_SYNC_IN_PROGRESS_MESSAGE,
    type CorosSyncResult,
} from '@roxcoach/bff/core/constants/coros.constants'
import type { SyncState } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'

type CorosUiError = { message: string }

const IMPORT_FAILED = 'Could not save imported activities. Try syncing again.'
const CLEAR_FAILED = 'Could not clear your COROS activities. Try again.'

const ERROR_MESSAGES: Partial<Record<ErrorCode, string>> = {
    [ErrorCode.COROS_SESSION_EXPIRED]: 'COROS needs your permission again. Reconnect it.',
    [ErrorCode.COROS_NO_CONNECTION]: 'Connect COROS before syncing.',
    [ErrorCode.COROS_API_REQUEST]: 'Could not reach COROS. Try again later.',
    [ErrorCode.COROS_API_RESPONSE]: 'COROS could not complete the request. Try again later.',
    [ErrorCode.COROS_TOOL_REFUSED]: 'COROS refused the request. Try again later.',
    [ErrorCode.COROS_ACTIVITY_FORMAT]:
        'COROS sent your activities in a format that could not be read. Try again later.',
    [ErrorCode.COROS_RATE_LIMIT]: 'COROS is limiting requests. Try again later.',
    [ErrorCode.COROS_INVALID_FIT]:
        'COROS sent an activity file that could not be read. The other activities were imported.',
    [ErrorCode.COROS_CONFIGURATION]: 'COROS is not configured on the server. Contact support.',
    [ErrorCode.COROS_CONNECTION_WRITE]: 'Could not save your COROS connection. Try again.',
    [ErrorCode.COROS_CONNECTION_QUERY]: 'Could not load your COROS connection. Try again.',
    [ErrorCode.TRAINING_COROS_ACTIVITY_INSERT]: IMPORT_FAILED,
    [ErrorCode.TRAINING_COROS_ACTIVITY_INSERT_ERR]: IMPORT_FAILED,
    [ErrorCode.TRAINING_SOURCE_ACTIVITIES_DELETE]: CLEAR_FAILED,
    [ErrorCode.TRAINING_SOURCE_ACTIVITIES_DELETE_ERR]: CLEAR_FAILED,
    [ErrorCode.TRAINING_FILE_STORAGE_REMOVE]: CLEAR_FAILED,
    [ErrorCode.TRAINING_FILE_STORAGE_REMOVE_ERR]: CLEAR_FAILED,
    [ErrorCode.COROS_SYNC_ENQUEUE]: 'Could not start the COROS sync. Try again.',
    [ErrorCode.COROS_SYNC_FAILED]: 'The COROS sync stopped before finishing. Try again.',
}

const GENERIC_ERROR_MESSAGE = 'COROS could not complete the request. Try again.'

export const messageForCorosError = ({ message }: CorosUiError): string => {
    if (message === COROS_SYNC_IN_PROGRESS_MESSAGE) return message
    const errorCode = Object.values(ErrorCode).find((code) => code === message)
    return (errorCode && ERROR_MESSAGES[errorCode]) || GENERIC_ERROR_MESSAGE
}

const activities = (count: number) => `${count} ${count === 1 ? 'activity' : 'activities'}`

export const corosSyncMessage = ({
    imported,
    skipped,
    remaining,
    quotaReached,
}: CorosSyncResult): string => {
    if (imported === 0 && skipped === 0 && remaining === 0) return 'No new activities.'
    const parts = [`Imported ${activities(imported)}.`]
    if (skipped > 0) parts.push(`${skipped} already in Roxcoach.`)
    if (remaining > 0)
        parts.push(
            quotaReached
                ? `${remaining} left: COROS allows 50 downloads a day. Sync again tomorrow.`
                : `${remaining} not ready in COROS yet. Sync again later.`
        )
    return parts.join(' ')
}

// A failed run may have stored part of its work, so only a successful run that imported nothing
// leaves the stored activities as they were.
export const corosSyncChangedActivities = ({
    status,
    result,
}: SyncState<CorosSyncResult>): boolean =>
    status !== 'succeeded' || result === null || result.imported > 0
