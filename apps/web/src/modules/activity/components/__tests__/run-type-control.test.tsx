import { describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DEFAULT_RUN_TYPE_RULES } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { RunTypeControl } from '@/modules/activity/components/run-type-control'

const renderControl = (props: Partial<Parameters<typeof RunTypeControl>[0]> = {}) => {
    const onChange = vi.fn()
    render(
        <RunTypeControl
            activityId="act-1"
            runType="long"
            manual={false}
            rules={DEFAULT_RUN_TYPE_RULES}
            onChange={onChange}
            pending={false}
            {...props}
        />
    )
    return onChange
}

describe('RunTypeControl', () => {
    it('shows the current type (Long run, Fast run, Chill run)', () => {
        renderControl({ runType: 'long' })
        expect(screen.getByTestId('run-type-select')).toHaveTextContent('Long run')
        cleanup()
        renderControl({ runType: 'fast' })
        expect(screen.getByTestId('run-type-select')).toHaveTextContent('Fast run')
        cleanup()
        renderControl({ runType: 'chill' })
        expect(screen.getByTestId('run-type-select')).toHaveTextContent('Chill run')
    })

    it('shows None when the run has no type', () => {
        renderControl({ runType: null })
        expect(screen.getByTestId('run-type-select')).toHaveTextContent('None')
    })

    it('explains the rules, and leaves them out until they load', () => {
        renderControl()
        expect(screen.getByTestId('run-type-rules')).toHaveTextContent(
            'a run faster than 5:00/km is fast, otherwise chill'
        )
        cleanup()
        renderControl({ rules: undefined })
        expect(screen.queryByTestId('run-type-rules')).toBeNull()
    })

    it('shows no hint when the rules set the type', () => {
        renderControl()
        expect(screen.queryByTestId('run-type-hint')).toBeNull()
        expect(screen.queryByTestId('run-type-reset')).toBeNull()
    })

    it('says Set by you and offers Use my rules when manual', () => {
        const onChange = renderControl({ manual: true })
        expect(screen.getByTestId('run-type-hint')).toHaveTextContent('Set by you')
        expect(screen.getByTestId('run-type-reset')).toHaveTextContent('Use my rules')
        fireEvent.click(screen.getByTestId('run-type-reset'))
        expect(onChange).toHaveBeenCalledWith('auto')
    })

    it('calls onChange with none when None is picked', async () => {
        const onChange = renderControl()
        fireEvent.click(screen.getByTestId('run-type-select'))
        const option = await screen.findByTestId('run-type-option-none')
        fireEvent.pointerDown(option, { pointerType: 'mouse' })
        fireEvent.mouseUp(option)
        fireEvent.click(option)
        await waitFor(() => expect(onChange).toHaveBeenCalledWith('none'))
    })

    it('calls onChange with chill when Chill run is picked', async () => {
        const onChange = renderControl()
        fireEvent.click(screen.getByTestId('run-type-select'))
        const option = await screen.findByTestId('run-type-option-chill')
        expect(option).toHaveTextContent('Chill run')
        fireEvent.pointerDown(option, { pointerType: 'mouse' })
        fireEvent.mouseUp(option)
        fireEvent.click(option)
        await waitFor(() => expect(onChange).toHaveBeenCalledWith('chill'))
    })

    it('disables the controls while pending', () => {
        renderControl({ manual: true, pending: true })
        expect(screen.getByTestId('run-type-select')).toBeDisabled()
        expect(screen.getByTestId('run-type-reset')).toBeDisabled()
    })
})
