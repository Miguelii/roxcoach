import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SYNC_START_MESSAGE } from '@roxcoach/bff/core/constants/sync.constants'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import type { TrpcKeyed } from '@/lib/__mocks__/trpc-path'
import { CorosCard } from '@/modules/coros/components/coros-card'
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

describe('CorosCard', () => {
    it('sends a disconnected athlete to the server route that starts OAuth', () => {
        current().statusQuery.data = corosStatus({ connected: false, lastSyncedAt: null })
        render(<CorosCard />)

        expect(screen.getByTestId('coros-connect')).toHaveTextContent('Connect COROS')
        expect(screen.getByTestId('coros-connect')).toHaveAttribute(
            'href',
            '/api/coros/oauth/start'
        )
        expect(screen.getByTestId('coros-status-pill')).toHaveTextContent('Not connected')
        expect(screen.queryByTestId('coros-sync')).toBeNull()
    })

    it('offers to reconnect an expired authorization and still disconnects', () => {
        current().statusQuery.data = corosStatus({ connected: false, needsReconnect: true })
        render(<CorosCard />)

        expect(screen.getByTestId('coros-connect')).toHaveTextContent('Reconnect COROS')
        expect(screen.queryByTestId('coros-sync')).toBeNull()
        expect(screen.getByTestId('coros-disconnect')).toBeEnabled()
    })

    it('shows the connection and starts a sync', async () => {
        current().sync.mutateAsync.mockResolvedValue({ startedAt: 't1' })
        render(<CorosCard />)

        expect(screen.getByTestId('coros-last-synced')).toHaveTextContent('Last synced')
        expect(screen.getByTestId('coros-imported-count')).toHaveTextContent(
            '12 activities imported'
        )
        fireEvent.click(screen.getByTestId('coros-sync'))

        await waitFor(() => {
            expect(current().toast.info).toHaveBeenCalledWith(SYNC_START_MESSAGE)
        })
    })

    it('locks every action while a sync runs', () => {
        current().statusQuery.data = corosStatus({
            sync: { ...IDLE, status: 'running', startedAt: 't1' },
        })
        render(<CorosCard />)

        expect(screen.getByTestId('coros-sync-spinner')).toBeInTheDocument()
        expect(screen.getByTestId('coros-sync')).toBeDisabled()
        expect(screen.getByTestId('coros-clear')).toBeDisabled()
        expect(screen.getByTestId('coros-disconnect')).toBeDisabled()
    })

    it('toasts why the last sync failed, never inline', () => {
        current().statusQuery.data = corosStatus({
            sync: {
                ...IDLE,
                status: 'failed',
                startedAt: 't1',
                errorCode: ErrorCode.COROS_INVALID_FIT,
            },
        })
        render(<CorosCard />)

        expect(current().toast.error).toHaveBeenCalledTimes(1)
        expect(screen.queryByTestId('coros-sync-result')).toBeNull()
    })

    it('asks before disconnecting', async () => {
        render(<CorosCard />)
        fireEvent.click(screen.getByTestId('coros-disconnect'))
        expect(current().disconnect.mutateAsync).not.toHaveBeenCalled()

        fireEvent.click(await screen.findByTestId('coros-disconnect-confirm'))

        await waitFor(() => {
            expect(current().disconnect.mutateAsync).toHaveBeenCalledTimes(1)
        })
    })

    it('asks before clearing, then says how many were cleared', async () => {
        current().clear.mutateAsync.mockResolvedValue({ deleted: 12 })
        render(<CorosCard />)
        fireEvent.click(screen.getByTestId('coros-clear'))
        fireEvent.click(await screen.findByTestId('coros-clear-confirm'))

        await waitFor(() => {
            expect(current().toast.success).toHaveBeenCalledWith('Cleared 12 COROS activities.')
        })
        expect(current().refreshActivityPages).toHaveBeenCalledTimes(1)
    })

    it('renders nothing when the status could not load', () => {
        current().statusQuery.data = undefined
        const { container } = render(<CorosCard />)

        expect(container).toBeEmptyDOMElement()
    })
})
