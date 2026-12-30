import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { NextRaceDTO } from '@roxcoach/bff/modules/training/types/progress'
import { NextRace } from '@/modules/dashboard-triathlon/components/next-race'

const IRONMAN: NextRaceDTO = {
    raceId: 'race-1',
    name: 'IRONMAN 70.3 Portugal',
    raceType: 'ironman',
    raceDate: '2027-03-21',
    daysLeft: 109,
    targetTimeS: 21600,
    priority: 'A',
    racePaceSPerKm: 240,
}

describe('NextRace', () => {
    it('shows a multisport race with its goal and type and no pace', () => {
        render(<NextRace race={IRONMAN} />)

        expect(screen.getByTestId('race-banner-name')).toHaveTextContent('IRONMAN 70.3 Portugal')
        expect(screen.getByTestId('race-banner-days')).toHaveTextContent('109 days to go')
        expect(screen.getByTestId('race-banner-goal')).toHaveTextContent('6:00:00')
        expect(screen.getByTestId('race-banner-type')).toHaveTextContent('Ironman')
        expect(screen.queryByTestId('race-banner-pace')).toBeNull()
    })

    it('shows the pace and not the type of a running race', () => {
        render(<NextRace race={{ ...IRONMAN, name: '10K', raceType: 'running' }} />)

        expect(screen.getByTestId('race-banner-pace')).toHaveTextContent('4:00')
        expect(screen.queryByTestId('race-banner-type')).toBeNull()
    })
})
