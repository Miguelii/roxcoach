import { describe, expect, it } from 'vitest'
import {
    ZEPP_SYNC_IN_PROGRESS_MESSAGE,
    type ZeppSyncResult,
} from '@roxcoach/bff/core/constants/zepp.constants'
import type { SyncState } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    messageForZeppError,
    zeppSyncChangedActivities,
    zeppSyncMessage,
} from '@/modules/zepp/utils/zepp-ui.utils'

type ZeppSync = SyncState<ZeppSyncResult>

const finished = (overrides: Partial<ZeppSync>): ZeppSync => ({
    status: 'succeeded',
    startedAt: '2026-12-03T10:00:00.000Z',
    finishedAt: '2026-12-03T10:01:00.000Z',
    result: { imported: 0, skipped: 4, updated: 0, remaining: 0 },
    errorCode: null,
    ...overrides,
})

describe('messageForZeppError', () => {
    it('turns the error codes the server sends into actionable copy', () => {
        expect(messageForZeppError({ message: ErrorCode.ZEPP_LOGIN_REJECTED })).toBe(
            'Zepp did not accept this email or password.'
        )
        expect(messageForZeppError({ message: ErrorCode.ZEPP_SESSION_EXPIRED })).toBe(
            'Your Zepp session expired. Sign in again.'
        )
        expect(messageForZeppError({ message: ErrorCode.ZEPP_NO_CONNECTION })).toBe(
            'Connect Zepp before syncing.'
        )
        expect(messageForZeppError({ message: ErrorCode.ZEPP_SYNC_ENQUEUE })).toBe(
            'Could not start the Zepp sync. Try again.'
        )
        expect(messageForZeppError({ message: ErrorCode.ZEPP_SYNC_FAILED })).toBe(
            'The Zepp sync stopped before finishing. Try again.'
        )
    })

    it('passes the in-progress message through', () => {
        expect(messageForZeppError({ message: ZEPP_SYNC_IN_PROGRESS_MESSAGE })).toBe(
            ZEPP_SYNC_IN_PROGRESS_MESSAGE
        )
    })

    it('falls back to a generic message for anything else and never echoes the raw message', () => {
        expect(messageForZeppError({ message: 'boom with secret' })).toBe(
            'Zepp could not complete the request. Try again.'
        )
    })
})

describe('zeppSyncMessage', () => {
    it('counts the imported runs, in the singular too', () => {
        expect(zeppSyncMessage({ imported: 2, skipped: 0, updated: 0, remaining: 0 })).toBe(
            'Imported 2 activities.'
        )
        expect(zeppSyncMessage({ imported: 1, skipped: 0, updated: 0, remaining: 0 })).toBe(
            'Imported 1 activity.'
        )
    })

    it('adds the runs that were already there and the call to press Sync again', () => {
        expect(zeppSyncMessage({ imported: 2, skipped: 1, updated: 0, remaining: 3 })).toBe(
            'Imported 2 activities. 1 already in Roxcoach. More activities to sync. Press Sync again to continue.'
        )
    })

    it('counts the updated runs, alone or after the imported ones', () => {
        expect(zeppSyncMessage({ imported: 0, skipped: 0, updated: 3, remaining: 0 })).toBe(
            'Updated 3 activities.'
        )
        expect(zeppSyncMessage({ imported: 1, skipped: 0, updated: 1, remaining: 0 })).toBe(
            'Imported 1 activity. Updated 1 activity.'
        )
    })

    it('says so when there is nothing new', () => {
        expect(zeppSyncMessage({ imported: 0, skipped: 0, updated: 0, remaining: 0 })).toBe(
            'No new activities.'
        )
    })
})

describe('zeppSyncChangedActivities', () => {
    it('is false after a successful run that imported and updated nothing', () => {
        expect(zeppSyncChangedActivities(finished({}))).toBe(false)
    })

    it.each([
        ['imported', { imported: 1, skipped: 0, updated: 0, remaining: 0 }],
        ['updated', { imported: 0, skipped: 4, updated: 2, remaining: 0 }],
    ])('is true after a run that %s activities', (_, result) => {
        expect(zeppSyncChangedActivities(finished({ result }))).toBe(true)
    })

    it('is true after a failed run, which may have stored part of its work', () => {
        expect(
            zeppSyncChangedActivities(
                finished({ status: 'failed', result: null, errorCode: ErrorCode.ZEPP_IMPORT })
            )
        ).toBe(true)
    })

    it('is true when the stored result could not be read', () => {
        expect(zeppSyncChangedActivities(finished({ result: null }))).toBe(true)
    })
})
