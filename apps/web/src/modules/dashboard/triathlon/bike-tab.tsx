'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { PersonalBests } from '@/modules/dashboard/personal-bests/personal-bests'
import { PersonalBestsCardLoading } from '@/modules/dashboard/personal-bests/personal-bests-card'
import { RideProgress } from '@/modules/dashboard/progress/ride-progress'
import { RideProgressLoading } from '@/modules/dashboard/progress/ride-progress-view'

type Props = {
    range: ProgressRange
    today: string
}

export function BikeTab({ range, today }: Props) {
    return (
        <div data-testid="triathlon-bike" className="flex flex-col gap-4">
            <PersonalBests range={range} sport="ride" />
            <RideProgress range={range} today={today} />
        </div>
    )
}

export function BikeTabLoading() {
    return (
        <div className="flex flex-col gap-4">
            <PersonalBestsCardLoading sport="ride" />
            <RideProgressLoading />
        </div>
    )
}
