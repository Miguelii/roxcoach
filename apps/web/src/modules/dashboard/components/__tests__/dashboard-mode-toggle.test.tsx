import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { DashboardModeSwitch } from '@/modules/dashboard/components/dashboard-mode-switch'
import { DashboardModeToggle } from '@/modules/dashboard/components/dashboard-mode-toggle'
import { DASHBOARD_MODE_COOKIE } from '@/modules/dashboard/constants/dashboard.constants'
import type { TrpcKeyed } from '@/lib/__mocks__/trpc-path'

const mocks = vi.hoisted(() => ({
    getProfileQuery: vi.fn(),
    useMutation: vi.fn(),
    mutate: vi.fn(),
}))

vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const { routeTrpc } = await import('@/lib/__mocks__/trpc-path')
    return {
        ...(await importOriginal<typeof import('@tanstack/react-query')>()),
        useQuery: (options: TrpcKeyed) =>
            routeTrpc({ 'athlete.getProfile': mocks.getProfileQuery }, options),
        useMutation: (options: TrpcKeyed) =>
            routeTrpc({ 'athlete.setDashboardMode': mocks.useMutation }, options),
        useQueryClient: () => ({
            cancelQueries: vi.fn(),
            getQueryData: vi.fn(),
            setQueryData: vi.fn(),
            invalidateQueries: vi.fn(),
        }),
    }
})

describe('DashboardModeSwitch', () => {
    it('marks the active mode and reports a change', () => {
        const onChange = vi.fn()
        render(<DashboardModeSwitch mode="strength" onChange={onChange} testIdPrefix="m" />)

        expect(screen.getByTestId('m-strength')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('m-triathlon')).toHaveAttribute('aria-selected', 'false')
        fireEvent.click(screen.getByTestId('m-triathlon'))
        expect(onChange).toHaveBeenCalledWith('triathlon')
    })

    it('labels the modes Triathlon and Strength, with no running or ironman option', () => {
        render(<DashboardModeSwitch mode="triathlon" onChange={vi.fn()} testIdPrefix="m" compact />)

        expect(screen.getByTestId('m-triathlon')).toHaveTextContent('Triathlon')
        expect(screen.getByTestId('m-strength')).toHaveTextContent('Strength')
        expect(screen.queryByTestId('m-run')).toBeNull()
        expect(screen.queryByTestId('m-ironman')).toBeNull()
    })

    it('marks the triathlon mode with an icon', () => {
        render(<DashboardModeSwitch mode="triathlon" onChange={vi.fn()} testIdPrefix="m" compact />)

        expect(screen.getByTestId('m-triathlon-icon')).toBeInTheDocument()
    })

    it('lays the two modes out in two columns', () => {
        render(<DashboardModeSwitch mode="triathlon" onChange={vi.fn()} testIdPrefix="m" />)

        expect(screen.getByTestId('m-list')).toHaveClass('grid-cols-2')
    })
})

describe('DashboardModeToggle', () => {
    beforeEach(() => {
        mocks.mutate.mockReset()
        mocks.useMutation.mockReturnValue({ mutate: mocks.mutate })
    })

    it('shows the remembered mode until the profile arrives, and a skeleton without one', () => {
        mocks.getProfileQuery.mockReturnValue({ data: undefined })
        const { unmount } = render(<DashboardModeToggle testIdPrefix="t" initialMode="strength" />)
        expect(screen.getByTestId('t-strength')).toHaveAttribute('aria-selected', 'true')
        expect(screen.queryByTestId('t-loading')).toBeNull()
        unmount()

        render(<DashboardModeToggle testIdPrefix="t" />)
        expect(screen.getByTestId('t-loading')).toBeInTheDocument()
    })

    it('prefers the profile over the remembered mode', () => {
        mocks.getProfileQuery.mockReturnValue({ data: { dashboardMode: 'triathlon' } })
        render(<DashboardModeToggle testIdPrefix="t" initialMode="strength" />)

        expect(screen.getByTestId('t-triathlon')).toHaveAttribute('aria-selected', 'true')
    })

    it('remembers the saved mode in the cookie the server reads', () => {
        mocks.getProfileQuery.mockReturnValue({ data: { dashboardMode: 'strength' } })
        render(<DashboardModeToggle testIdPrefix="t" />)

        expect(document.cookie).toContain(`${DASHBOARD_MODE_COOKIE}=strength`)
    })

    it('shows the saved mode and saves a change', () => {
        mocks.getProfileQuery.mockReturnValue({ data: { dashboardMode: 'triathlon' } })
        render(<DashboardModeToggle testIdPrefix="t" />)

        expect(screen.getByTestId('t-triathlon')).toHaveAttribute('aria-selected', 'true')
        fireEvent.click(screen.getByTestId('t-strength'))
        expect(mocks.mutate).toHaveBeenCalledWith({ mode: 'strength' })
    })

    it('saves the triathlon mode and remembers it in the cookie', () => {
        mocks.getProfileQuery.mockReturnValue({ data: { dashboardMode: 'strength' } })
        const { rerender } = render(<DashboardModeToggle testIdPrefix="t" />)

        fireEvent.click(screen.getByTestId('t-triathlon'))
        expect(mocks.mutate).toHaveBeenCalledWith({ mode: 'triathlon' })

        mocks.getProfileQuery.mockReturnValue({ data: { dashboardMode: 'triathlon' } })
        rerender(<DashboardModeToggle testIdPrefix="t" />)
        expect(document.cookie).toContain(`${DASHBOARD_MODE_COOKIE}=triathlon`)
    })

    it('shows a placeholder while the profile loads', () => {
        mocks.getProfileQuery.mockReturnValue({ data: undefined })
        render(<DashboardModeToggle testIdPrefix="t" />)

        expect(screen.getByTestId('t-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('t-triathlon')).toBeNull()
    })
})
