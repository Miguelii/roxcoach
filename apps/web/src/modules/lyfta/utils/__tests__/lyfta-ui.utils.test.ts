import { describe, expect, it } from 'vitest'
import {
    LYFTA_SYNC_IN_PROGRESS_MESSAGE,
    type LyftaSyncResult,
} from '@roxcoach/bff/core/constants/lyfta.constants'
import type { SyncState } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    lyftaSyncChangedActivities,
    messageForLyftaError,
} from '@/modules/lyfta/utils/lyfta-ui.utils'

type LyftaSync = SyncState<LyftaSyncResult>

const finished = (overrides: Partial<LyftaSync>): LyftaSync => ({
    status: 'succeeded',
    startedAt: '2026-12-03T10:00:00.000Z',
    finishedAt: '2026-12-03T10:01:00.000Z',
    result: { created: 0, updated: 0, hasMore: false },
    errorCode: null,
    ...overrides,
})

describe('messageForLyftaError', () => {
    it('turns the sync error codes into actionable copy', () => {
        expect(messageForLyftaError({ message: ErrorCode.LYFTA_SYNC_ENQUEUE })).toBe(
            'Could not start the Lyfta sync. Try again.'
        )
        expect(messageForLyftaError({ message: ErrorCode.LYFTA_SYNC_FAILED })).toBe(
            'The Lyfta sync stopped before finishing. Try again.'
        )
    })

    it('passes the in-progress message through and hides anything else', () => {
        expect(messageForLyftaError({ message: LYFTA_SYNC_IN_PROGRESS_MESSAGE })).toBe(
            LYFTA_SYNC_IN_PROGRESS_MESSAGE
        )
        expect(messageForLyftaError({ message: 'boom with secret' })).toBe(
            'Lyfta could not complete the request. Try again.'
        )
    })
})

describe('lyftaSyncChangedActivities', () => {
    it('is false after a successful run that created and updated nothing', () => {
        expect(lyftaSyncChangedActivities(finished({}))).toBe(false)
    })

    it.each([
        ['created', { created: 3, updated: 0, hasMore: false }],
        ['updated', { created: 0, updated: 1, hasMore: false }],
    ])('is true after a run that %s workouts', (_, result) => {
        expect(lyftaSyncChangedActivities(finished({ result }))).toBe(true)
    })

    it('is true after a failed run, which may have stored part of its work', () => {
        expect(
            lyftaSyncChangedActivities(
                finished({ status: 'failed', result: null, errorCode: ErrorCode.LYFTA_IMPORT })
            )
        ).toBe(true)
    })

    it('is true when the stored result could not be read', () => {
        expect(lyftaSyncChangedActivities(finished({ result: null }))).toBe(true)
    })
})
