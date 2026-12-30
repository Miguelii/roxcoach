import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import type { CorosSyncResult } from '@roxcoach/bff/core/constants/coros.constants'
import type { TrpcKeyed } from '@/lib/__mocks__/trpc-path'
import { useSyncCoros } from '@/modules/coros/hooks/use-sync-coros'
import {
    corosStatus,
    IDLE,
    makeCorosMocks,
    stubMatchMedia,
} from '@/modules/coros/__fixtures__/coros-test-setup'

type MocksHolder = { mocks: ReturnType<typeof makeCorosMocks> | null }

const holder = vi.hoisted((): MocksHolder => ({ mocks: null }))
const current = () => {
    holder.mocks ??= makeCorosMocks()
    return holder.mocks
}

vi.mock('sonner', () => ({
    toast: {
        success: (...args: string[]) => current().toast.success(...args),
        info: (...args: string[]) => current().toast.info(...args),
        error: (...args: string[]) => current().toast.error(...args),
    },
}))
vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))
vi.mock('@/hooks/use-refresh-activity-pages', () => ({
    useRefreshActivityPages: () => current().refreshActivityPages,
}))
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const { routeTrpc } = await import('@/lib/__mocks__/trpc-path')
    return {
        ...(await importOriginal<typeof import('@tanstack/react-query')>()),
        useQuery: (options: TrpcKeyed) =>
            routeTrpc(
                {
                    'coros.getConnectionStatus': () => current().statusQuery,
                    'coros.getActivityCount': () => ({ data: { count: 12 }, isError: false }),
                },
                options
            ),
        useMutation: (options: TrpcKeyed) =>
            routeTrpc(
                {
                    'coros.syncActivities': () => current().sync,
                    'coros.disconnect': () => current().disconnect,
                    'coros.clearActivities': () => current().clear,
                },
                options
            ),
        useQueryClient: () => ({ invalidateQueries: current().invalidate }),
    }
})

beforeEach(() => {
    stubMatchMedia()
    holder.mocks = makeCorosMocks()
})

const finishSync = (result: CorosSyncResult) => {
    current().statusQuery.data = corosStatus({
        sync: { ...IDLE, status: 'running', startedAt: 't1' },
    })
    const { rerender } = renderHook(() => useSyncCoros())
    current().statusQuery.data = corosStatus({
        sync: { ...IDLE, status: 'succeeded', startedAt: 't1', result },
    })
    rerender()
}

describe('useSyncCoros', () => {
    it('lists COROS only when it is connected', () => {
        expect(renderHook(() => useSyncCoros()).result.current).toMatchObject({
            id: 'coros',
            name: 'COROS',
            status: 'connected',
        })

        current().statusQuery.data = corosStatus({ connected: false })
        expect(renderHook(() => useSyncCoros()).result.current.status).toBe('disconnected')
    })

    it('stays out of the list while its status loads or fails', () => {
        current().statusQuery = { data: undefined, isPending: true, isError: false }
        expect(renderHook(() => useSyncCoros()).result.current.status).toBe('disconnected')

        current().statusQuery = { data: undefined, isPending: false, isError: true }
        expect(renderHook(() => useSyncCoros()).result.current.status).toBe('disconnected')
    })

    it('announces a complete sync as a success', () => {
        finishSync({ imported: 2, skipped: 1, remaining: 0, quotaReached: false })

        expect(current().toast.success).toHaveBeenCalledWith(
            'COROS synced: Imported 2 activities. 1 already in Roxcoach.'
        )
    })

    it('explains the daily limit when it stopped the sync', () => {
        finishSync({ imported: 50, skipped: 0, remaining: 30, quotaReached: true })

        expect(current().toast.info).toHaveBeenCalledWith(
            'Imported 50 activities. 30 left: COROS allows 50 downloads a day. Sync again tomorrow.'
        )
        expect(current().toast.success).not.toHaveBeenCalled()
    })

    it('says an activity is still being processed when nothing else is left', () => {
        finishSync({ imported: 0, skipped: 0, remaining: 1, quotaReached: false })

        expect(current().toast.info).toHaveBeenCalledWith(
            'Imported 0 activities. 1 not ready in COROS yet. Sync again later.'
        )
    })
})
