import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { SyncState } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { useProviderSync } from '@/hooks/use-provider-sync'

type Result = { imported: number }

const STARTED_AT = '2026-12-16T10:00:00.000Z'
const IN_PROGRESS = 'Already syncing'

const mocks = vi.hoisted(() => ({ refreshActivityPages: vi.fn() }))

vi.mock('@/hooks/use-refresh-activity-pages', () => ({
    useRefreshActivityPages: () => mocks.refreshActivityPages,
}))

const state = (overrides: Partial<SyncState<Result>> = {}): SyncState<Result> => ({
    status: 'idle',
    startedAt: null,
    finishedAt: null,
    result: null,
    errorCode: null,
    ...overrides,
})

const RUNNING = state({ status: 'running', startedAt: STARTED_AT })
const SUCCEEDED = state({ status: 'succeeded', startedAt: STARTED_AT, result: { imported: 2 } })
const FAILED = state({ status: 'failed', startedAt: STARTED_AT, errorCode: 'E1' })

const setup = (initial: SyncState<Result>) => {
    const mutation = {
        mutateAsync: vi.fn().mockResolvedValue({ startedAt: STARTED_AT }),
        reset: vi.fn(),
        isPending: false,
    }
    const spies = {
        invalidateStatus: vi.fn().mockResolvedValue(null),
        invalidateImported: vi.fn().mockResolvedValue(null),
        onStarted: vi.fn(),
        onInProgress: vi.fn(),
        onSynced: vi.fn(),
        onFailed: vi.fn(),
    }
    const hook = renderHook(
        ({ sync }) =>
            useProviderSync<Result>({
                ...spies,
                sync,
                mutation,
                inProgressMessage: IN_PROGRESS,
                messageForError: ({ message }) =>
                    message === IN_PROGRESS ? message : `Mapped ${message}`,
                changedActivities: ({ result }) => result === null || result.imported > 0,
            }),
        { initialProps: { sync: initial } }
    )
    return { ...hook, mutation, spies }
}

describe('useProviderSync', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('starts a run and refreshes the status', async () => {
        const { result, mutation, spies } = setup(state())
        await act(() => result.current.sync())
        expect(spies.onStarted).toHaveBeenCalledTimes(1)
        expect(mutation.reset).toHaveBeenCalledTimes(1)
        expect(spies.invalidateStatus).toHaveBeenCalledTimes(1)
        expect(result.current.isSyncing).toBe(false)
    })

    it('reports a run that is already in progress without an error', async () => {
        const { result, mutation, spies } = setup(state())
        mutation.mutateAsync.mockRejectedValue(new Error(IN_PROGRESS))
        await act(() => result.current.sync())
        expect(spies.onInProgress).toHaveBeenCalledWith(IN_PROGRESS)
        expect(spies.onFailed).not.toHaveBeenCalled()
        expect(result.current.errorMessage).toBeNull()
    })

    it('keeps the mapped error of a failed start until it is cleared', async () => {
        const { result, mutation, spies } = setup(state())
        mutation.mutateAsync.mockRejectedValue(new Error('E2'))
        await act(() => result.current.sync())
        expect(spies.onFailed).toHaveBeenCalledWith('Mapped E2')
        expect(result.current.errorMessage).toBe('Mapped E2')
        act(() => result.current.clearError())
        expect(result.current.errorMessage).toBeNull()
    })

    it('announces a finished run once and refreshes what it imported', () => {
        const { rerender, spies } = setup(RUNNING)
        rerender({ sync: SUCCEEDED })
        rerender({ sync: { ...SUCCEEDED } })
        expect(spies.onSynced).toHaveBeenCalledExactlyOnceWith({ imported: 2 })
        expect(spies.invalidateImported).toHaveBeenCalledTimes(1)
        expect(mocks.refreshActivityPages).toHaveBeenCalledTimes(1)
    })

    it('leaves the activity pages alone when nothing changed', () => {
        const { rerender, spies } = setup(RUNNING)
        rerender({ sync: { ...SUCCEEDED, result: { imported: 0 } } })
        expect(spies.invalidateImported).toHaveBeenCalledTimes(1)
        expect(mocks.refreshActivityPages).not.toHaveBeenCalled()
    })

    it('maps the stored error of a failed run and forgets it when dismissed', () => {
        const { result, rerender, spies } = setup(RUNNING)
        rerender({ sync: FAILED })
        expect(spies.onFailed).toHaveBeenCalledExactlyOnceWith('Mapped E1')
        expect(result.current.errorMessage).toBe('Mapped E1')
        act(() => result.current.clearError())
        expect(result.current.errorMessage).toBeNull()
    })

    it('shows the result of the last run until it is dismissed', () => {
        const { result } = setup(SUCCEEDED)
        expect(result.current.syncResult).toEqual({ imported: 2 })
        act(() => result.current.clearResult())
        expect(result.current.syncResult).toBeNull()
    })
})
