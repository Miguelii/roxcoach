import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SettingsTabs } from '@/modules/settings/components/settings-tabs'

const panels = {
    profile: <div data-testid="panel-profile" />,
    dashboard: <div data-testid="panel-dashboard" />,
}

describe('SettingsTabs', () => {
    it('shows the profile tab by default', () => {
        render(<SettingsTabs {...panels} />)
        expect(screen.getByTestId('panel-profile')).toBeInTheDocument()
        expect(screen.queryByTestId('panel-dashboard')).toBeNull()
    })

    it('has only the Profile and Dashboard tabs', () => {
        render(<SettingsTabs {...panels} />)
        expect(screen.getByTestId('settings-tab-profile')).toHaveTextContent('Profile')
        expect(screen.getByTestId('settings-tab-dashboard')).toHaveTextContent('Dashboard')
        expect(screen.queryByTestId('settings-tab-goals')).toBeNull()
        expect(screen.queryByTestId('settings-tab-integrations')).toBeNull()
        expect(screen.queryByTestId('settings-tab-availability')).toBeNull()
    })

    it('mounts the dashboard panel when its tab is first opened', async () => {
        render(<SettingsTabs {...panels} />)
        fireEvent.click(screen.getByTestId('settings-tab-dashboard'))
        await waitFor(() => {
            expect(screen.getByTestId('panel-dashboard')).toBeVisible()
        })
        expect(screen.getByTestId('panel-profile')).toBeInTheDocument()
    })

    it('keeps an unsaved edit in one panel after switching tabs and back', async () => {
        render(
            <SettingsTabs
                profile={<input data-testid="profile-input" defaultValue="" />}
                dashboard={panels.dashboard}
            />
        )
        fireEvent.change(screen.getByTestId('profile-input'), { target: { value: 'draft' } })
        fireEvent.click(screen.getByTestId('settings-tab-dashboard'))
        await waitFor(() => {
            expect(screen.getByTestId('panel-dashboard')).toBeVisible()
        })
        fireEvent.click(screen.getByTestId('settings-tab-profile'))
        await waitFor(() => {
            expect(screen.getByTestId('profile-input')).toBeVisible()
        })
        expect(screen.getByTestId('profile-input')).toHaveValue('draft')
    })

    it('opens the dashboard tab when initialTab is dashboard', () => {
        render(<SettingsTabs {...panels} initialTab="dashboard" />)
        expect(screen.getByTestId('panel-dashboard')).toBeVisible()
    })

    it.each(['goals', 'integrations', 'nope'])('falls back to profile for %s', (tab) => {
        render(<SettingsTabs {...panels} initialTab={tab} />)
        expect(screen.getByTestId('panel-profile')).toBeVisible()
    })
})
