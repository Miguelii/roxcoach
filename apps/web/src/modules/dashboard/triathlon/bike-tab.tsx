'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { PersonalBests } from '@/modules/dashboard/personal-bests/personal-bests'
import { PersonalBestsCardLoading } from '@/modules/dashboard/personal-bests/personal-bests-card'
import { CardCell, CardGrid } from '@/modules/dashboard/progress/card-grid'
import { RideProgress } from '@/modules/dashboard/progress/ride-progress'
import { RideProgressLoading } from '@/modules/dashboard/progress/ride-progress-view'

type Props = {
    range: ProgressRange
    today: string
}

export function BikeTab({ range, today }: Props) {
    return (
        <CardGrid testId="triathlon-bike">
            <CardCell width="half">
                <PersonalBests range={range} sport="ride" />
            </CardCell>
            <RideProgress range={range} today={today} />
        </CardGrid>
    )
}

export function BikeTabLoading() {
    return (
        <CardGrid>
            <CardCell width="half">
                <PersonalBestsCardLoading sport="ride" />
            </CardCell>
            <RideProgressLoading />
        </CardGrid>
    )
}
