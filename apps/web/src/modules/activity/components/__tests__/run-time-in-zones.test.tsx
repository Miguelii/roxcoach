import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { HrHistogram } from '@roxcoach/bff/modules/training/types/progress'
import { ActivityView } from '@/modules/activity/components/activity-view'
import { makeActivity, makeLap } from '@/modules/calendar/__fixtures__/fixtures'

const BOUNDS = zoneBoundsBpm({ maxHr: 190, restingHr: 50 })
const HISTOGRAM: HrHistogram = {
    v: 1,
    bins: [
        [120, 60, 150],
        [150, 120, 300],
        [200, 60, 150],
    ],
}
const LAPS = [makeLap({ lapIndex: 1 }), makeLap({ lapIndex: 2, movingTimeS: 290 })]

describe('ActivityView run time in zones', () => {
    it('shows the time in zones of a run from its histogram', () => {
        render(
            <ActivityView
                activity={makeActivity()}
                laps={LAPS}
                strengthSets={[]}
                hrHistogram={HISTOGRAM}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.getByTestId('hr-zones')).toBeInTheDocument()
        expect(screen.getByTestId('hr-zone-3-time')).toHaveTextContent('2:00')
        expect(screen.getByTestId('hr-zone-3-share')).toHaveTextContent('50%')
    })

    it('shows the zones of a run without splits', () => {
        render(
            <ActivityView
                activity={makeActivity()}
                laps={[]}
                strengthSets={[]}
                hrHistogram={HISTOGRAM}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.getByTestId('hr-zones')).toBeInTheDocument()
    })

    it('points to Settings when the zones are unknown', () => {
        render(
            <ActivityView
                activity={makeActivity()}
                laps={LAPS}
                strengthSets={[]}
                hrHistogram={HISTOGRAM}
                hrZoneBounds={null}
            />
        )

        expect(screen.getByTestId('hr-zones-empty')).toBeInTheDocument()
    })

    it('shows no zones without a histogram or without bins', () => {
        const { unmount } = render(
            <ActivityView
                activity={makeActivity()}
                laps={LAPS}
                strengthSets={[]}
                hrHistogram={null}
                hrZoneBounds={BOUNDS}
            />
        )
        expect(screen.queryByTestId('hr-zones')).toBeNull()

        unmount()
        render(
            <ActivityView
                activity={makeActivity()}
                laps={LAPS}
                strengthSets={[]}
                hrHistogram={{ v: 1, bins: [] }}
                hrZoneBounds={BOUNDS}
            />
        )
        expect(screen.queryByTestId('hr-zones')).toBeNull()
    })

    it('shows no zones for a cross activity', () => {
        render(
            <ActivityView
                activity={makeActivity({ category: 'cross' })}
                laps={LAPS}
                strengthSets={[]}
                hrHistogram={HISTOGRAM}
                hrZoneBounds={BOUNDS}
            />
        )

        expect(screen.queryByTestId('hr-zones')).toBeNull()
    })
})
