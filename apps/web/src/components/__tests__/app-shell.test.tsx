/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppShell, type ShellSession } from '@/components/app-shell'
import {
    CoachPanelProvider,
    useCoachEnabled,
    useCoachPanel,
} from '@/modules/coach/components/coach-panel-context'
import type { TrpcKeyed } from '@/lib/__mocks__/trpc-path'

const mocks = vi.hoisted(() => ({
    mutateAsync: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    toastError: vi.fn(),
    setDashboardMode: vi.fn(),
    pathname: '/dashboard',
}))

vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const { routeTrpc } = await import('@/lib/__mocks__/trpc-path')
    return {
        ...(await importOriginal<typeof import('@tanstack/react-query')>()),
        useQuery: (options: TrpcKeyed) =>
            routeTrpc(
                { 'athlete.getProfile': () => ({ data: { dashboardMode: 'triathlon' } }) },
                options
            ),
        useMutation: (options: TrpcKeyed) =>
            routeTrpc(
                {
                    'athlete.setDashboardMode': () => ({ mutate: mocks.setDashboardMode }),
                    'auth.logout': () => ({ mutateAsync: mocks.mutateAsync, isPending: false }),
                },
                options
            ),
    }
})

vi.mock('next/navigation', () => ({
    usePathname: () => mocks.pathname,
    useRouter: () => ({
        push: vi.fn(),
        replace: mocks.replace,
        refresh: mocks.refresh,
        prefetch: vi.fn(),
    }),
}))

vi.mock('sonner', () => ({ toast: { error: mocks.toastError } }))

const sessionOf = (isAdmin = false): Promise<ShellSession> =>
    Promise.resolve({ isAdmin, coachEnabled: true, dashboardMode: null })

// The shell reads the session promise with use(), so the render settles inside an async act.
const renderShell = async (ui: ReactElement) => {
    await act(async () => {
        render(ui)
    })
}

beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: true,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
        onchange: null,
    }))
})

const clickLogout = async (queryClient: QueryClient) => {
    await renderShell(
        <QueryClientProvider client={queryClient}>
            <AppShell session={sessionOf()}>content</AppShell>
        </QueryClientProvider>
    )
    fireEvent.click(screen.getByTestId('logout-button'))
}

describe('AppShell logout', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('calls the logout mutation, then replaces to /login and refreshes', async () => {
        mocks.mutateAsync.mockResolvedValue({ status: 200 })
        const queryClient = new QueryClient()
        queryClient.setQueryData(['private-data'], 'sensitive')

        await clickLogout(queryClient)

        await waitFor(() => {
            expect(mocks.refresh).toHaveBeenCalledTimes(1)
        })
        expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
        expect(mocks.mutateAsync).toHaveBeenCalledTimes(1)
        expect(mocks.replace).toHaveBeenCalledWith('/login')
        expect(mocks.replace.mock.invocationCallOrder[0]).toBeLessThan(
            mocks.refresh.mock.invocationCallOrder[0] ?? 0
        )
        expect(mocks.toastError).not.toHaveBeenCalled()
    })

    it('shows a toast and does not navigate when the logout fails', async () => {
        mocks.mutateAsync.mockRejectedValue(new Error('hash_auth_logout_sign_out'))
        const queryClient = new QueryClient()
        queryClient.setQueryData(['private-data'], 'sensitive')

        await clickLogout(queryClient)

        await waitFor(() => {
            expect(mocks.toastError).toHaveBeenCalledWith('Could not log out. Please try again.')
        })
        expect(mocks.replace).not.toHaveBeenCalled()
        expect(mocks.refresh).not.toHaveBeenCalled()
        expect(queryClient.getQueryData(['private-data'])).toBe('sensitive')
        queryClient.clear()
    })
})

describe('AppShell navigation', () => {
    it('lists Dashboard, Calendar and Races in the sidebar and mobile navigation', async () => {
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <AppShell session={sessionOf(true)}>content</AppShell>
            </QueryClientProvider>
        )
        const desktopNav = screen.getByTestId('nav-desktop')
        expect(desktopNav.textContent).toMatch(/Dashboard.*Calendar.*Events.*Goals.*Integrations/u)
        expect(desktopNav).not.toHaveTextContent('Settings')
        expect(screen.getByTestId('nav-settings')).toHaveAttribute('href', '/settings')
        expect(desktopNav).not.toContainElement(screen.getByTestId('nav-settings'))

        expect(screen.getByTestId('nav-logs')).toHaveAttribute('href', '/logs')
        expect(desktopNav).toContainElement(screen.getByTestId('nav-logs'))

        const mobileNav = screen.getByTestId('nav-mobile')
        expect(mobileNav.textContent).toMatch(/Dashboard.*Calendar.*Integrations.*More/u)
        expect(mobileNav).not.toHaveTextContent('Logs')
        expect(mobileNav).not.toHaveTextContent('Events')
        expect(mobileNav).not.toHaveTextContent('Settings')
    })

    it('hides the Logs link from a user without the admin flag', async () => {
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <AppShell session={sessionOf()}>content</AppShell>
            </QueryClientProvider>
        )

        expect(screen.queryByTestId('nav-logs')).toBeNull()
        expect(screen.getByTestId('nav-desktop')).not.toHaveTextContent('Logs')
    })

    it('toggles the desktop coach preference and stores it in a cookie', async () => {
        const Probe = () => <span data-testid="coach-enabled">{String(useCoachEnabled())}</span>
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <CoachPanelProvider>
                    <AppShell session={sessionOf()}>content</AppShell>
                    <Probe />
                </CoachPanelProvider>
            </QueryClientProvider>
        )
        expect(screen.getByTestId('coach-enabled')).toHaveTextContent('true')
        fireEvent.click(screen.getByTestId('coach-toggle'))
        expect(screen.getByTestId('coach-enabled')).toHaveTextContent('false')
        expect(document.cookie).toContain('coach_enabled=0')
        fireEvent.click(screen.getByTestId('coach-toggle'))
        expect(screen.getByTestId('coach-enabled')).toHaveTextContent('true')
        expect(document.cookie).toContain('coach_enabled=1')
    })

    it('has a direct Log out button at the bottom of the sidebar, with no account dropdown', async () => {
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <AppShell session={sessionOf()}>content</AppShell>
            </QueryClientProvider>
        )

        expect(screen.getByTestId('logout-button')).toHaveTextContent('Log out')
        expect(screen.queryByTestId('account-menu-trigger')).toBeNull()
    })

    it('has no Log out button in the phone top bar', async () => {
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <AppShell session={sessionOf()}>content</AppShell>
            </QueryClientProvider>
        )

        expect(screen.queryByTestId('logout-button-mobile')).toBeNull()
    })

    it('logs out from the More drawer', async () => {
        mocks.mutateAsync.mockResolvedValue({ status: 200 })
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <AppShell session={sessionOf()}>content</AppShell>
            </QueryClientProvider>
        )

        fireEvent.click(screen.getByTestId('nav-more'))
        fireEvent.click(await screen.findByTestId('logout-button-drawer'))

        await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/login'))
    })

    it('selects More on the phone inside an event', async () => {
        mocks.pathname = '/races/abc'
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <AppShell session={sessionOf()}>content</AppShell>
            </QueryClientProvider>
        )

        expect(screen.getByTestId('nav-more')).toHaveAttribute('aria-selected', 'true')
        mocks.pathname = '/dashboard'
    })

    it('has the dashboard mode switch at the bottom of the sidebar and saves a change', async () => {
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <AppShell session={sessionOf()}>content</AppShell>
            </QueryClientProvider>
        )

        expect(screen.getByTestId('nav-mode-triathlon')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('nav-mode-list')).toHaveClass('grid-cols-2')
        expect(screen.queryByTestId('nav-mode-run')).toBeNull()
        expect(screen.queryByTestId('nav-mode-ironman')).toBeNull()
        fireEvent.click(screen.getByTestId('nav-mode-strength'))
        expect(mocks.setDashboardMode).toHaveBeenCalledWith({ mode: 'strength' })
    })

    it('changes the dashboard mode from the phone top bar drawer and closes it', async () => {
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <AppShell session={sessionOf()}>content</AppShell>
            </QueryClientProvider>
        )

        fireEvent.click(screen.getByTestId('header-dashboard-mode'))
        expect(await screen.findByTestId('drawer-mode-list')).toHaveClass('grid-cols-2')
        expect(screen.queryByTestId('drawer-mode-ironman')).toBeNull()
        fireEvent.click(screen.getByTestId('drawer-mode-strength'))

        expect(mocks.setDashboardMode).toHaveBeenCalledWith({ mode: 'strength' })
        await waitFor(() =>
            expect(screen.getByTestId('dashboard-mode-drawer')).toHaveAttribute(
                'data-state',
                'closed'
            )
        )
    })

    it('opens the coach panel from the mobile nav button', async () => {
        const Probe = () => <span data-testid="coach-state">{String(useCoachPanel().open)}</span>
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <CoachPanelProvider>
                    <AppShell session={sessionOf()}>content</AppShell>
                    <Probe />
                </CoachPanelProvider>
            </QueryClientProvider>
        )
        expect(screen.getByTestId('coach-state')).toHaveTextContent('false')
        fireEvent.click(screen.getByTestId('nav-coach'))
        expect(screen.getByTestId('coach-state')).toHaveTextContent('true')
    })
})

describe('AppShell session', () => {
    it('renders the page and the navigation before the session arrives', async () => {
        const pending = new Promise<ShellSession>(() => {})
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <CoachPanelProvider
                    initialEnabled={pending.then(({ coachEnabled }) => coachEnabled)}
                >
                    <AppShell session={pending}>
                        <main data-testid="page">content</main>
                    </AppShell>
                </CoachPanelProvider>
            </QueryClientProvider>
        )

        expect(screen.getByTestId('page')).toHaveTextContent('content')
        expect(screen.getByTestId('nav-desktop-indicator')).toBeInTheDocument()
        expect(screen.getByTestId('logout-button')).toBeInTheDocument()
        expect(screen.queryByTestId('nav-logs')).toBeNull()
        expect(screen.queryByTestId('coach-toggle')).toBeNull()
    })

    it('starts the coach toggle on the preference the server read', async () => {
        await renderShell(
            <QueryClientProvider client={new QueryClient()}>
                <CoachPanelProvider initialEnabled={Promise.resolve(false)}>
                    <AppShell session={sessionOf()}>content</AppShell>
                </CoachPanelProvider>
            </QueryClientProvider>
        )

        expect(screen.getByTestId('coach-toggle')).toHaveAttribute('aria-checked', 'false')
    })
})
