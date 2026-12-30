import { vi } from 'vitest'
import type { CorosSyncResult } from '@roxcoach/bff/core/constants/coros.constants'
import type { SyncState } from '@roxcoach/bff/core/helpers/sync-state.helper'

export type CorosStatus = {
    available: boolean
    connected: boolean
    needsReconnect: boolean
    lastSyncedAt: string | null
    sync: SyncState<CorosSyncResult>
}

type StatusQuery = { data: CorosStatus | undefined; isPending: boolean; isError: boolean }

export const IDLE: CorosStatus['sync'] = {
    status: 'idle',
    startedAt: null,
    finishedAt: null,
    result: null,
    errorCode: null,
}

export const corosStatus = (overrides: Partial<CorosStatus> = {}): CorosStatus => ({
    available: true,
    connected: true,
    needsReconnect: false,
    lastSyncedAt: '2026-12-15T10:00:00.000Z',
    sync: IDLE,
    ...overrides,
})

const mutation = () => ({ mutateAsync: vi.fn(), reset: vi.fn(), isPending: false })

export const makeCorosMocks = () => {
    const statusQuery: StatusQuery = { data: corosStatus(), isPending: false, isError: false }
    return {
        statusQuery,
        sync: mutation(),
        disconnect: mutation(),
        clear: mutation(),
        invalidate: vi.fn(async () => {}),
        refreshActivityPages: vi.fn(),
        toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
    }
}

export const stubMatchMedia = () =>
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        addEventListener: () => {},
        removeEventListener: () => {},
    }))
