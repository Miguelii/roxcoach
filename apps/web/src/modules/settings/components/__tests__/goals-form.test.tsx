import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DEFAULT_RUN_TYPE_RULES } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { describeRunTypeRules } from '@roxcoach/bff/core/utils/weekly-goals.utils'
import { GoalsForm } from '@/modules/settings/components/goals-form'
import type { GoalsFormValues } from '@/modules/settings/hooks/use-goals-form'

const DEFAULTS: GoalsFormValues = {
    weeklyRunKm: '',
    weeklyRideKm: '',
    longRunsPerWeek: '',
    fastRunsPerWeek: '',
    chillRunsPerWeek: '',
    strengthSessionsPerWeek: '',
    shortRunMaxKm: '1',
    longRunMinKm: '7',
    fastPace: '5:00',
}

describe('GoalsForm', () => {
    it('shows the rule summary for the current thresholds', async () => {
        render(<GoalsForm defaults={DEFAULTS} onSubmit={vi.fn()} />)
        expect(screen.getByTestId('goals-rule-summary')).toHaveTextContent(
            describeRunTypeRules(DEFAULT_RUN_TYPE_RULES)
        )
        fireEvent.change(screen.getByTestId('goals-long-run-km'), { target: { value: '8' } })
        await waitFor(() =>
            expect(screen.getByTestId('goals-rule-summary')).toHaveTextContent(
                describeRunTypeRules({ ...DEFAULT_RUN_TYPE_RULES, longRunMinM: 8000 })
            )
        )
    })

    it('sends the converted values on save', async () => {
        const onSubmit = vi.fn().mockResolvedValue(null)
        render(<GoalsForm defaults={DEFAULTS} onSubmit={onSubmit} />)
        fireEvent.change(screen.getByTestId('goals-weekly-km'), { target: { value: '20' } })
        fireEvent.change(screen.getByTestId('goals-ride-distance'), { target: { value: '120' } })
        fireEvent.change(screen.getByTestId('goals-long-runs'), { target: { value: '1' } })
        fireEvent.change(screen.getByTestId('goals-chill-runs'), { target: { value: '3' } })
        fireEvent.change(screen.getByTestId('goals-fast-pace'), { target: { value: '4:30' } })
        fireEvent.click(screen.getByTestId('goals-save'))
        await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
        expect(onSubmit).toHaveBeenCalledWith({
            weeklyRunDistanceM: 20000,
            weeklyRideDistanceM: 120000,
            longRunsPerWeek: 1,
            fastRunsPerWeek: null,
            chillRunsPerWeek: 3,
            strengthSessionsPerWeek: null,
            runTypeRules: { shortRunMaxM: 1000, longRunMinM: 7000, fastPaceSPerKm: 270 },
        })
    })

    it('groups each goal under its sport section, with run types under running', () => {
        render(<GoalsForm defaults={DEFAULTS} onSubmit={vi.fn()} />)
        const run = screen.getByTestId('goals-section-run')
        const ride = screen.getByTestId('goals-section-ride')
        const strength = screen.getByTestId('goals-section-strength')
        expect(screen.getByTestId('goals-section-run-title')).toHaveTextContent('Running')
        expect(screen.getByTestId('goals-section-ride-title')).toHaveTextContent('Bike')
        expect(screen.getByTestId('goals-section-strength-title')).toHaveTextContent('Strength')
        for (const id of [
            'goals-weekly-km',
            'goals-long-runs',
            'goals-chill-runs',
            'goals-fast-pace',
        ])
            expect(run).toContainElement(screen.getByTestId(id))
        expect(run).toContainElement(screen.getByTestId('goals-rule-summary'))
        expect(ride).toContainElement(screen.getByTestId('goals-ride-distance'))
        expect(strength).toContainElement(screen.getByTestId('goals-strength-sessions'))
    })

    it('names the chill runs goal without a heart rate zone', () => {
        render(<GoalsForm defaults={DEFAULTS} onSubmit={vi.fn()} />)
        expect(screen.getByTestId('goals-chill-runs-label')).toHaveTextContent(
            'Chill runs per week'
        )
        expect(screen.getByTestId('goals-section-run')).not.toHaveTextContent('Z2')
    })

    it('labels the bike distance field', () => {
        render(<GoalsForm defaults={DEFAULTS} onSubmit={vi.fn()} />)
        expect(screen.getByTestId('goals-ride-distance-label')).toHaveTextContent(
            'Weekly distance (km)'
        )
    })

    it('shows a field error under the bike distance and does not save it', async () => {
        const onSubmit = vi.fn()
        render(<GoalsForm defaults={DEFAULTS} onSubmit={onSubmit} />)
        fireEvent.change(screen.getByTestId('goals-ride-distance'), { target: { value: '0.5' } })
        fireEvent.click(screen.getByTestId('goals-save'))
        expect(await screen.findByTestId('goals-ride-distance-error')).toHaveTextContent(
            'Enter km from 1 to 1000'
        )
        expect(onSubmit).not.toHaveBeenCalled()
    })

    it('shows a field error and does not save an invalid pace', async () => {
        const onSubmit = vi.fn()
        render(<GoalsForm defaults={DEFAULTS} onSubmit={onSubmit} />)
        fireEvent.change(screen.getByTestId('goals-fast-pace'), { target: { value: 'abc' } })
        fireEvent.click(screen.getByTestId('goals-save'))
        expect(await screen.findByTestId('goals-fast-pace-error')).toBeInTheDocument()
        expect(onSubmit).not.toHaveBeenCalled()
    })
})
