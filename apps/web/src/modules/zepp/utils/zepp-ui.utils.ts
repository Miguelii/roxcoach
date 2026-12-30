import {
    ZEPP_SYNC_IN_PROGRESS_MESSAGE,
    type ZeppSyncResult,
} from '@roxcoach/bff/core/constants/zepp.constants'
import type { SyncState } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'

type ZeppUiError = { message: string }

const ERROR_MESSAGES: Partial<Record<ErrorCode, string>> = {
    [ErrorCode.ZEPP_LOGIN_REJECTED]: 'Zepp did not accept this email or password.',
    [ErrorCode.ZEPP_SESSION_EXPIRED]: 'Your Zepp session expired. Sign in again.',
    [ErrorCode.ZEPP_NO_CONNECTION]: 'Connect Zepp before syncing.',
    [ErrorCode.ZEPP_API_REQUEST]: 'Could not reach Zepp. Check your connection and try again.',
    [ErrorCode.ZEPP_API_RESPONSE]: 'Zepp could not complete the request. Try again later.',
    [ErrorCode.ZEPP_CONFIGURATION]: 'Zepp is not configured on the server. Contact support.',
    [ErrorCode.ZEPP_CONNECTION_WRITE]: 'Could not save your Zepp connection. Try again.',
    [ErrorCode.ZEPP_CONNECTION_QUERY]: 'Could not load your Zepp connection. Try again.',
    [ErrorCode.ZEPP_IMPORT]: 'Could not save imported activities. Try syncing again.',
    [ErrorCode.TRAINING_SOURCE_ACTIVITIES_DELETE]:
        'Could not clear your Zepp activities. Try again.',
    [ErrorCode.TRAINING_SOURCE_ACTIVITIES_DELETE_ERR]:
        'Could not clear your Zepp activities. Try again.',
    [ErrorCode.TRAINING_ZEPP_ACTIVITY_INSERT_ERR]:
        'Could not save imported activities. Try syncing again.',
    [ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT_ERR]:
        'Could not load your training history. Try syncing again.',
    [ErrorCode.ZEPP_SYNC_ENQUEUE]: 'Could not start the Zepp sync. Try again.',
    [ErrorCode.ZEPP_SYNC_FAILED]: 'The Zepp sync stopped before finishing. Try again.',
}

const GENERIC_ERROR_MESSAGE = 'Zepp could not complete the request. Try again.'

export const messageForZeppError = ({ message }: ZeppUiError): string => {
    if (message === ZEPP_SYNC_IN_PROGRESS_MESSAGE) return message
    const errorCode = Object.values(ErrorCode).find((code) => code === message)
    return (errorCode && ERROR_MESSAGES[errorCode]) || GENERIC_ERROR_MESSAGE
}

const activities = (count: number) => `${count} ${count === 1 ? 'activity' : 'activities'}`

export const zeppSyncMessage = ({
    imported,
    skipped,
    updated,
    remaining,
}: ZeppSyncResult): string => {
    if (imported === 0 && skipped === 0 && updated === 0 && remaining === 0)
        return 'No new activities.'
    const parts: string[] = []
    if (imported > 0 || updated === 0) parts.push(`Imported ${activities(imported)}.`)
    if (updated > 0) parts.push(`Updated ${activities(updated)}.`)
    if (skipped > 0) parts.push(`${skipped} already in Roxcoach.`)
    if (remaining > 0) parts.push('More activities to sync. Press Sync again to continue.')
    return parts.join(' ')
}

// A failed run may have stored part of its work (activities are imported one by one), so only a
// successful run that imported and updated nothing leaves the stored activities as they were.
export const zeppSyncChangedActivities = ({ status, result }: SyncState<ZeppSyncResult>): boolean =>
    status !== 'succeeded' || result === null || result.imported + result.updated > 0
