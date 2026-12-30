import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { IntegrationsTab } from '@/modules/settings/components/integrations-tab'
import type { TrpcKeyed } from '@/lib/__mocks__/trpc-path'

type StatusQuery = {
    data: { connected: boolean; lastSyncedAt: null; syncing: boolean }
    isPending: boolean
    isError: boolean
    refetch: () => void
}

type CorosStatusQuery = Omit<StatusQuery, 'data'> & {
    data: StatusQuery['data'] & { available: boolean; needsReconnect: boolean }
}

type StatusQueries = {
    lyfta: StatusQuery | null
    zepp: StatusQuery | null
    coros: CorosStatusQuery | null
}

const pendingQuery = { data: undefined, isPending: true, isError: false, refetch: vi.fn() }
const idleMutation = { mutateAsync: vi.fn(), reset: vi.fn(), isPending: false }
const statusQuery = (connected: boolean): StatusQuery => ({
    data: { connected, lastSyncedAt: null, syncing: false },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
})

const corosQuery = (available: boolean, connected = false): CorosStatusQuery => {
    const query = statusQuery(connected)
    return { ...query, data: { ...query.data, available, needsReconnect: false } }
}

const status = vi.hoisted((): StatusQueries => ({ lyfta: null, zepp: null, coros: null }))

vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))
vi.mock('@/hooks/use-refresh-activity-pages', () => ({
    useRefreshActivityPages: () => vi.fn(),
}))
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const { routeTrpc } = await import('@/lib/__mocks__/trpc-path')
    return {
        ...(await importOriginal<typeof import('@tanstack/react-query')>()),
        useQuery: (options: TrpcKeyed) =>
            routeTrpc(
                {
                    'lyfta.getConnectionStatus': () => status.lyfta ?? pendingQuery,
                    'zepp.getConnectionStatus': () => status.zepp ?? pendingQuery,
                    'coros.getConnectionStatus': () => status.coros ?? pendingQuery,
                    'coros.getActivityCount': () => pendingQuery,
                    'lyfta.getActivityCount': () => pendingQuery,
                    'zepp.getActivityCount': () => pendingQuery,
                },
                options
            ),
        useMutation: (options: TrpcKeyed) =>
            routeTrpc(
                {
                    'lyfta.connect': () => idleMutation,
                    'lyfta.syncWorkouts': () => idleMutation,
                    'lyfta.disconnect': () => idleMutation,
                    'zepp.connect': () => idleMutation,
                    'zepp.syncActivities': () => idleMutation,
                    'zepp.disconnect': () => idleMutation,
                    'lyfta.clearActivities': () => idleMutation,
                    'zepp.clearActivities': () => idleMutation,
                    'coros.syncActivities': () => idleMutation,
                    'coros.disconnect': () => idleMutation,
                    'coros.clearActivities': () => idleMutation,
                },
                options
            ),
        useQueryClient: () => ({ invalidateQueries: vi.fn() }),
    }
})

describe('IntegrationsTab', () => {
    beforeEach(() => {
        status.lyfta = null
        status.zepp = null
        status.coros = null
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: false,
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => false,
            onchange: null,
        }))
    })

    it('has a heading and a tab per integration, showing Lyfta first', () => {
        render(<IntegrationsTab />)

        expect(screen.getByTestId('integrations-tab')).toBeInTheDocument()
        expect(screen.getByTestId('integrations-heading')).toHaveTextContent('Integrations')
        expect(screen.getByTestId('integrations-tab-lyfta')).toHaveTextContent('Lyfta')
        expect(screen.getByTestId('integrations-tab-zepp')).toHaveTextContent('Zepp')
        expect(screen.getByTestId('lyfta-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('zepp-loading')).toBeNull()
    })

    it('opens the tab named in initialTab', () => {
        render(<IntegrationsTab initialTab="zepp" />)

        expect(screen.getByTestId('zepp-loading')).toBeVisible()
        expect(screen.queryByTestId('lyfta-loading')).toBeNull()
    })

    it('falls back to Lyfta for an unknown tab', () => {
        render(<IntegrationsTab initialTab="strava" />)

        expect(screen.getByTestId('lyfta-loading')).toBeVisible()
    })

    it('mounts a panel when its tab is first opened', async () => {
        render(<IntegrationsTab />)

        fireEvent.click(screen.getByTestId('integrations-tab-zepp'))
        await waitFor(() => {
            expect(screen.getByTestId('zepp-loading')).toBeVisible()
        })
        expect(screen.getByTestId('lyfta-loading')).toBeInTheDocument()
    })

    it('shows each connection state in its tab', () => {
        status.lyfta = statusQuery(false)
        status.zepp = statusQuery(true)
        render(<IntegrationsTab initialTab="zepp" />)

        expect(screen.getByTestId('integrations-tab-lyfta-status')).toHaveTextContent(
            'Not connected'
        )
        expect(screen.getByTestId('integrations-tab-zepp-status')).toHaveTextContent('Connected')
        expect(screen.getByTestId('integrations-tab-zepp-status')).not.toHaveTextContent('Not')
    })

    it('shows no state in a tab while its status loads', () => {
        render(<IntegrationsTab />)

        expect(screen.queryByTestId('integrations-tab-lyfta-status')).toBeNull()
        expect(screen.queryByTestId('integrations-tab-zepp-status')).toBeNull()
    })

    it('never mentions COROS while its status loads or the integration is off', () => {
        const { rerender } = render(<IntegrationsTab />)
        expect(screen.queryByTestId('integrations-tab-coros')).toBeNull()

        status.coros = corosQuery(false)
        rerender(<IntegrationsTab />)
        expect(screen.queryByTestId('integrations-tab-coros')).toBeNull()
    })

    it('falls back to Lyfta when the COROS tab is asked for and the integration is off', () => {
        status.coros = corosQuery(false)
        render(<IntegrationsTab initialTab="coros" />)

        expect(screen.getByTestId('lyfta-loading')).toBeVisible()
        expect(screen.queryByTestId('coros-card')).toBeNull()
    })

    it('shows the COROS tab, its state and its card when the integration is on', () => {
        status.coros = corosQuery(true, true)
        render(<IntegrationsTab initialTab="coros" />)

        expect(screen.getByTestId('integrations-tab-coros-status')).toHaveTextContent('Connected')
        expect(screen.getByTestId('coros-card')).toBeVisible()
    })
})
