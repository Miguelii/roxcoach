import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ActivityView } from '@/modules/activity/components/activity-view'
import { makeActivity } from '@/modules/calendar/__fixtures__/fixtures'

describe('ActivityView run calories', () => {
    it('shows the calories of a run', () => {
        render(
            <ActivityView
                activity={makeActivity({ calories: 411.6 })}
                laps={[]}
                strengthSets={[]}
            />
        )

        expect(screen.getByTestId('metric-calories-value')).toHaveTextContent('412 kcal')
    })

    it('shows no calories when the run has none', () => {
        render(
            <ActivityView activity={makeActivity({ calories: null })} laps={[]} strengthSets={[]} />
        )

        expect(screen.queryByTestId('metric-calories-value')).toBeNull()
    })
})
