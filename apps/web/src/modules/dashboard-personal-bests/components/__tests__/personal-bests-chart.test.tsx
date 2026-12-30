import type { ComponentProps } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import type { PersonalBestDTO } from '@roxcoach/bff/modules/training/types/progress'
import { PersonalBestsChart } from '@/modules/dashboard-personal-bests/components/personal-bests-chart'

const ITEM: PersonalBestDTO = {
    distance: '5k',
    best: { timeS: 1338, date: '2026-10-18', kind: 'race', activityId: 'run-race' },
    goal: null,
    points: [
        {
            timeS: 1460,
            date: '2026-09-08',
            kind: 'segment',
            activityId: 'run-b',
            isNewBest: false,
        },
        {
            timeS: 1900,
            date: '2026-09-12',
            kind: 'segment',
            activityId: 'run-slow',
            isNewBest: false,
        },
        {
            timeS: 1450,
            date: '2026-09-20',
            kind: 'segment',
            activityId: 'run-a',
            isNewBest: false,
        },
        {
            timeS: 1338,
            date: '2026-10-18',
            kind: 'race',
            activityId: 'run-race',
            isNewBest: true,
        },
    ],
}

const SIZE = { width: 600, height: 260 }

beforeAll(() => {
    vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
    }))
})

type ChartProps = Partial<ComponentProps<typeof PersonalBestsChart>>

const renderChart = (props: ChartProps = {}) => {
    const onPin = vi.fn()
    const onPreview = vi.fn()
    render(
        <PersonalBestsChart
            item={ITEM}
            sport="run"
            from="2025-12-01"
            to="2026-12-01"
            size={SIZE}
            pinnedStart={null}
            previewStart={null}
            onPin={onPin}
            onPreview={onPreview}
            {...props}
        />
    )
    return { onPin, onPreview }
}

const scrub = (
    type: 'pointerDown' | 'pointerMove' | 'pointerOut',
    pointerType: 'mouse' | 'touch',
    clientX = 0
) => {
    const event = createEvent[type](screen.getByTestId('personal-bests-scrubber'), { clientX })
    Object.defineProperty(event, 'pointerType', { value: pointerType })
    Object.defineProperty(event, 'clientX', { value: clientX })
    fireEvent(screen.getByTestId('personal-bests-scrubber'), event)
}

describe('PersonalBestsChart', () => {
    it('marks one best per month and keeps the other results as plain dots', () => {
        renderChart()

        expect(screen.getAllByTestId(/^personal-bests-point-/u)).toHaveLength(2)
        expect(screen.getAllByTestId(/^personal-bests-other-/u)).toHaveLength(1)
    })

    it('colors only the plotted all-time record as the current record', () => {
        renderChart()

        expect(screen.getByTestId('personal-bests-point-0')).toHaveAttribute(
            'data-current-record',
            'false'
        )
        expect(screen.getByTestId('personal-bests-point-1')).toHaveAttribute(
            'data-current-record',
            'true'
        )
        expect(screen.getByTestId('personal-bests-point-1')).toHaveAttribute('data-marker', 'race')
        const currentRecordMarker = screen.getByTestId('personal-bests-current-record-marker-1')
        expect(currentRecordMarker).toHaveAttribute('fill', 'var(--color-green)')
        expect(currentRecordMarker).toHaveAttribute('points')
    })

    it('names the ride of each best', () => {
        const ride = {
            timeS: 2400,
            date: '2026-10-18',
            kind: 'segment' as const,
            activityId: 'ride-1',
        }
        renderChart({
            sport: 'ride',
            item: {
                distance: '20k',
                best: ride,
                goal: null,
                points: [{ ...ride, isNewBest: true }],
            },
        })

        expect(screen.getByTestId('personal-bests-point-0')).toHaveAttribute(
            'aria-label',
            '40:00. New record. In a ride, 18 Oct 2026. Only result of October 2026'
        )
    })

    it('does not mark a record outside the range as current', () => {
        renderChart({
            item: {
                ...ITEM,
                best: {
                    timeS: 1338,
                    date: '2025-11-18',
                    kind: 'race',
                    activityId: 'run-race',
                },
            },
        })

        expect(screen.getByTestId('personal-bests-point-1')).toHaveAttribute(
            'data-current-record',
            'false'
        )
    })

    it('keeps a race that is not the best of its month as a race, however slow', () => {
        renderChart({
            item: {
                ...ITEM,
                points: [
                    ...ITEM.points,
                    {
                        timeS: 2400,
                        date: '2026-10-25',
                        kind: 'race',
                        activityId: null,
                        isNewBest: false,
                    },
                ],
            },
        })

        const markers = screen
            .getAllByTestId(/^personal-bests-other-/u)
            .map((marker) => marker.getAttribute('data-marker'))
        expect(markers).toContain('race')
    })

    it('has nothing to pick when no result is in the range', () => {
        renderChart({ item: { ...ITEM, points: [] } })

        expect(screen.queryByTestId('personal-bests-point-0')).toBeNull()
        expect(screen.queryByTestId('personal-bests-scrubber')).toBeNull()
    })

    it('marks nothing until a month is picked', () => {
        renderChart()

        expect(screen.queryByTestId('personal-bests-guide')).toBeNull()
    })

    it('draws the guide line on the picked month only', () => {
        renderChart({ previewStart: '2026-10-01' })

        expect(screen.getByTestId('personal-bests-guide')).toBeInTheDocument()
        expect(screen.getByTestId('personal-bests-point-1')).toHaveAttribute('aria-pressed', 'true')
        expect(screen.getByTestId('personal-bests-point-0')).toHaveAttribute(
            'aria-pressed',
            'false'
        )
    })

    it('keeps the pinned month on screen while the mouse previews another', () => {
        renderChart({ pinnedStart: '2026-10-01', previewStart: '2026-09-01' })

        expect(screen.getByTestId('personal-bests-point-1')).toHaveAttribute('aria-pressed', 'true')
        expect(screen.getByTestId('personal-bests-point-0')).toHaveAttribute(
            'aria-pressed',
            'false'
        )
    })

    it('pins a month on keyboard focus', () => {
        const { onPin } = renderChart()

        fireEvent.focus(screen.getByTestId('personal-bests-point-0'))

        expect(onPin).toHaveBeenCalledWith('2026-09-01')
    })

    it('previews the month under the mouse and pins it on click', () => {
        const { onPin, onPreview } = renderChart()

        scrub('pointerMove', 'mouse', 599)
        expect(onPreview).toHaveBeenCalledWith('2026-10-01')
        expect(onPin).not.toHaveBeenCalled()

        scrub('pointerDown', 'mouse', 599)
        expect(onPin).toHaveBeenCalledWith('2026-10-01')
    })

    it('releases the pinned month when it is clicked again', () => {
        const { onPin } = renderChart({ pinnedStart: '2026-10-01' })

        scrub('pointerDown', 'mouse', 599)

        expect(onPin).toHaveBeenCalledWith(null)
    })

    it('pins the month under the finger while it taps or slides', () => {
        const { onPin, onPreview } = renderChart({ pinnedStart: '2026-10-01' })

        scrub('pointerDown', 'touch', 599)
        scrub('pointerMove', 'touch', 0)
        scrub('pointerOut', 'touch')

        expect(onPin.mock.calls).toEqual([['2026-10-01'], ['2026-09-01']])
        expect(onPreview).not.toHaveBeenCalled()
    })

    it('ends the preview, not the pin, when the mouse leaves', () => {
        const { onPin, onPreview } = renderChart({ pinnedStart: '2026-10-01' })

        scrub('pointerOut', 'mouse')

        expect(onPreview).toHaveBeenCalledWith(null)
        expect(onPin).not.toHaveBeenCalled()
    })
})
